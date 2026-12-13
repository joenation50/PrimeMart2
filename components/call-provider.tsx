'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Peer from 'peerjs';
import { Maximize2, Mic, MicOff, Minimize2, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

type CallState = 'idle' | 'calling' | 'receiving' | 'connected' | 'ended';
type CallType = 'audio' | 'video';
type Transport = 'native' | 'peerjs' | 'jitsi';

type CallTarget = {
  chatId: string;
  peerId?: string | null;
  name?: string | null;
  avatar?: string | null;
  callId?: string | null;
  roomName?: string | null;
};

type CallContextValue = {
  callState: CallState;
  callType: CallType;
  incomingCallType: CallType;
  callTimer: number;
  isMuted: boolean;
  isVideoOff: boolean;
  callError: string | null;
  target: CallTarget | null;
  transport: Transport;
  attachConversation: (target: CallTarget) => void;
  startCall: (type: CallType) => Promise<void>;
  acceptCall: () => Promise<void>;
  endCall: (notifyOther?: boolean) => Promise<void>;
};

const CallContext = createContext<CallContextValue | null>(null);
const STUN_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    ...(process.env.NEXT_PUBLIC_TURN_URL ? [{ urls: process.env.NEXT_PUBLIC_TURN_URL, username: process.env.NEXT_PUBLIC_TURN_USERNAME, credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL }] : []),
  ],
};

export function useCall() {
  const context = useContext(CallContext);
  if (!context) throw new Error('useCall must be used inside CallProvider');
  return context;
}

function SafeAvatar({ src, name, className = '' }: { src?: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'P';
  return <div className={cn('relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 text-xl font-black text-white', className)}>{src && !failed ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setFailed(true)} /> : <span>{initials}</span>}</div>;
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const supabaseRef = useRef(createBrowserSupabase());
  const currentUserRef = useRef<any>(null);
  const userChannelRef = useRef<any>(null);
  const peerRef = useRef<any>(null);
  const peerCallRef = useRef<any>(null);
  const nativeRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const targetRef = useRef<CallTarget | null>(null);
  const transportRef = useRef<Transport>('native');
  const stateRef = useRef<CallState>('idle');
  const typeRef = useRef<CallType>('audio');
  const timerRef = useRef(0);
  const callStartedRef = useRef(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ringRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  const [target, setTarget] = useState<CallTarget | null>(null);
  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<CallType>('audio');
  const [incomingCallType, setIncomingCallType] = useState<CallType>('audio');
  const [callTimer, setCallTimer] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [transport, setTransport] = useState<Transport>('native');
  const [isMinimized, setIsMinimized] = useState(false);
  const [userReady, setUserReady] = useState(false);

  const updateState = useCallback((next: CallState) => {
    stateRef.current = next;
    setCallState(next);
  }, []);

  const updateTransport = useCallback((next: Transport) => {
    transportRef.current = next;
    setTransport(next);
  }, []);

  const sendToUser = useCallback(async (userId: string | null | undefined, event: string, payload: any) => {
    if (!userId || !currentUserRef.current) return false;
    const channel = supabaseRef.current.channel(`user_call_${userId}`, { config: { broadcast: { self: false, ack: true } } });
    const subscribed = await new Promise<boolean>(resolve => channel.subscribe((status: string) => resolve(status === 'SUBSCRIBED')));
    if (!subscribed) { await supabaseRef.current.removeChannel(channel); return false; }
    const result = await channel.send({ type: 'broadcast', event, payload: { ...payload, sender_id: currentUserRef.current.id } });
    await supabaseRef.current.removeChannel(channel);
    return result === 'ok';
  }, []);

  const clearMedia = useCallback(() => {
    nativeRef.current?.close();
    nativeRef.current = null;
    peerCallRef.current?.close?.();
    peerCallRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    pendingIceRef.current = [];
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
  }, []);

  const startRinging = useCallback(() => {
    if (ringRef.current) clearInterval(ringRef.current);
    const beep = () => {
      try {
        navigator.vibrate?.([180, 100, 180]);
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;
        const context = new AudioContextClass();
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.frequency.value = 720;
        gain.gain.setValueAtTime(0.0001, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.1, context.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.22);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.25);
      } catch { /* Browser may require a user gesture for sound. */ }
    };
    beep();
    ringRef.current = setInterval(beep, 1800);
  }, []);

  const stopRinging = useCallback(() => {
    if (ringRef.current) clearInterval(ringRef.current);
    ringRef.current = null;
    navigator.vibrate?.(0);
  }, []);

  const mediaConstraints = useCallback((type: CallType): MediaStreamConstraints => ({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: type === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } } : false,
  }), []);

  const getLocalStream = useCallback(async (type: CallType) => {
    if (localStreamRef.current) return localStreamRef.current;
    const stream = await navigator.mediaDevices.getUserMedia(mediaConstraints(type));
    localStreamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    return stream;
  }, [mediaConstraints]);

  const fallbackTo = useCallback(async (next: Transport, reason: string) => {
    const active = targetRef.current;
    if (!active?.peerId || !active.callId || stateRef.current === 'idle' || stateRef.current === 'ended') return;
    if (transportRef.current === next) return;
    setCallError(reason);
    clearMedia();
    updateTransport(next);
    if (next === 'peerjs') {
      await sendToUser(active.peerId, 'call_fallback', { call_id: active.callId, transport: 'peerjs', type: typeRef.current, room_name: active.roomName });
      const stream = await getLocalStream(typeRef.current).catch(() => null);
      const peer = peerRef.current;
      if (!stream || !peer || peer.destroyed) return fallbackTo('jitsi', 'The browser connection could not start. Opening fallback…');
      try {
        const call = peer.call(`primemart-${active.peerId}`, stream, { metadata: { callId: active.callId, type: typeRef.current } });
        peerCallRef.current = call;
        call.on('stream', (remote: MediaStream) => {
          if (typeRef.current === 'video' && remoteVideoRef.current) remoteVideoRef.current.srcObject = remote;
          if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remote;
          updateState('connected');
        });
        call.on('error', () => fallbackTo('jitsi', 'Peer connection failed. Opening fallback…'));
        setCallError(null);
      } catch { await fallbackTo('jitsi', 'Peer connection failed. Opening fallback…'); }
    } else if (next === 'jitsi') {
      await sendToUser(active.peerId, 'call_fallback', { call_id: active.callId, transport: 'jitsi', type: typeRef.current, room_name: active.roomName });
      setCallError(null);
      updateState('connected');
    }
  }, [clearMedia, getLocalStream, sendToUser, updateState, updateTransport]);

  const createNativePeer = useCallback(async (isCaller: boolean) => {
    const active = targetRef.current;
    const user = currentUserRef.current;
    if (!active?.peerId || !active.callId || !user) return false;
    try {
      const stream = await getLocalStream(typeRef.current);
      const peer = new RTCPeerConnection(STUN_SERVERS);
      nativeRef.current = peer;
      stream.getTracks().forEach(track => peer.addTrack(track, stream));
      peer.ontrack = event => {
        const remote = event.streams[0];
        if (!remote) return;
        if (typeRef.current === 'video' && remoteVideoRef.current) remoteVideoRef.current.srcObject = remote;
        if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remote;
      };
      peer.onicecandidate = event => {
        if (event.candidate) sendToUser(active.peerId, 'call_ice', { call_id: active.callId, candidate: event.candidate.toJSON() });
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'connected') { setCallError(null); updateState('connected'); }
        if (peer.connectionState === 'failed' || peer.connectionState === 'closed') fallbackTo('peerjs', 'Direct browser connection failed. Trying second method…');
      };
      if (isCaller) {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        await sendToUser(active.peerId, 'call_offer', { call_id: active.callId, description: peer.localDescription });
      }
      return true;
    } catch {
      return false;
    }
  }, [fallbackTo, getLocalStream, sendToUser, updateState]);

  const acceptCall = useCallback(async () => {
    const active = targetRef.current;
    if (stateRef.current !== 'receiving' || !active?.peerId || !active.callId) return;
    stopRinging();
    setCallError(null);
    typeRef.current = incomingCallType;
    setCallType(incomingCallType);
    updateState('calling');
    await sendToUser(active.peerId, 'call_accepted', { call_id: active.callId, type: incomingCallType });
    const ready = await createNativePeer(false);
    if (!ready) await fallbackTo('peerjs', 'Direct browser connection failed. Trying second method…');
  }, [createNativePeer, fallbackTo, incomingCallType, sendToUser, stopRinging, updateState]);

  const endCall = useCallback(async (notifyOther = true) => {
    const previous = stateRef.current;
    const active = targetRef.current;
    const previousType = typeRef.current;
    const previousTimer = timerRef.current;
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    stopRinging();
    if (notifyOther && active?.peerId && active.callId) await sendToUser(active.peerId, 'call_ended', { call_id: active.callId });
    clearMedia();
    if (currentUserRef.current && active && previous !== 'idle' && previous !== 'ended') {
      await supabaseRef.current.from('messages').insert({ conversation_id: active.chatId, sender_id: currentUserRef.current.id, content: `${previousType === 'video' ? '📹 Video' : '📞 Voice'} call (${previousTimer ? `${Math.floor(previousTimer / 60)}m ${previousTimer % 60}s` : 'Missed'})`, message_type: 'system' });
    }
    timerRef.current = 0;
    setCallTimer(0);
    setIsMuted(false);
    setIsVideoOff(false);
    updateState('ended');
    setTimeout(() => { targetRef.current = null; setTarget(null); updateTransport('native'); updateState('idle'); }, 700);
  }, [clearMedia, sendToUser, stopRinging, updateState, updateTransport]);

  const startCall = useCallback(async (type: CallType) => {
    const user = currentUserRef.current;
    const active = targetRef.current;
    if (!user || !active?.peerId || stateRef.current !== 'idle') return;
    const callId = crypto.randomUUID();
    const nextTarget = { ...active, callId, roomName: `PrimeMart-${active.chatId}-${callId}` };
    targetRef.current = nextTarget;
    setTarget(nextTarget);
    typeRef.current = type;
    setCallType(type);
    updateTransport('native');
    setCallError(null);
    setIsMinimized(false);
    updateState('calling');
    const sent = await sendToUser(active.peerId, 'call_request', { call_id: callId, chat_id: active.chatId, type, room_name: nextTarget.roomName, peer_id: `primemart-${user.id}`, name: user.user_metadata?.name || user.email?.split('@')[0] || 'PrimeMart user', avatar: user.user_metadata?.avatar_url || null });
    if (!sent) { setCallError('PrimeMart could not reach the other user. Check that both accounts are online.'); updateState('idle'); return; }
    const ready = await createNativePeer(true);
    if (!ready) await fallbackTo('peerjs', 'Direct browser connection failed. Trying second method…');
    fallbackTimerRef.current = setTimeout(() => { if (stateRef.current === 'calling' && transportRef.current === 'native') fallbackTo('peerjs', 'Direct browser connection is taking too long. Trying second method…'); }, 12000);
  }, [createNativePeer, fallbackTo, sendToUser, updateState, updateTransport]);

  const attachConversation = useCallback((nextTarget: CallTarget) => {
    if (stateRef.current !== 'idle') return;
    targetRef.current = nextTarget;
    setTarget(nextTarget);
  }, []);

  useEffect(() => {
    let cancelled = false;
    supabaseRef.current.auth.getUser().then(({ data: { user } }) => { if (!cancelled) { currentUserRef.current = user; setUserReady(true); } });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!userReady || !currentUserRef.current) return;
    const user = currentUserRef.current;
    const peer = new Peer(`primemart-${user.id}`);
    peerRef.current = peer;
    peer.on('call', (call: any) => {
      const metadata = call.metadata || {};
      if (stateRef.current === 'idle' || metadata.callId !== targetRef.current?.callId) return;
      peerCallRef.current = call;
      getLocalStream(typeRef.current).then(stream => call.answer(stream)).catch(() => undefined);
      call.on('stream', (remote: MediaStream) => {
        if (typeRef.current === 'video' && remoteVideoRef.current) remoteVideoRef.current.srcObject = remote;
        if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remote;
        updateState('connected');
        setCallError(null);
      });
      call.on('error', () => fallbackTo('jitsi', 'Second browser connection failed. Opening fallback…'));
    });
    peer.on('error', () => { if (stateRef.current !== 'idle') setCallError('The second browser connection is unavailable.'); });
    return () => { peer.destroy(); if (peerRef.current === peer) peerRef.current = null; };
  }, [fallbackTo, getLocalStream, updateState, userReady]);

  useEffect(() => {
    if (!userReady || !currentUserRef.current) return;
    const user = currentUserRef.current;
    const channel = supabaseRef.current.channel(`user_call_${user.id}`, { config: { broadcast: { self: false, ack: true } } });
    userChannelRef.current = channel;
    channel
      .on('broadcast', { event: 'call_request' }, ({ payload }: any) => {
        if (!payload?.sender_id || payload.sender_id === user.id || stateRef.current !== 'idle' || !payload.chat_id || !payload.call_id) return;
        const nextTarget = { chatId: payload.chat_id, peerId: payload.sender_id, callId: payload.call_id, roomName: payload.room_name, name: payload.name || 'PrimeMart user', avatar: payload.avatar || null };
        targetRef.current = nextTarget;
        setTarget(nextTarget);
        typeRef.current = payload.type === 'video' ? 'video' : 'audio';
        setIncomingCallType(typeRef.current);
        setCallType(typeRef.current);
        setIsMinimized(false);
        updateTransport('native');
        updateState('receiving');
        startRinging();
      })
      .on('broadcast', { event: 'call_accepted' }, async ({ payload }: any) => {
        if (stateRef.current !== 'calling' || payload?.call_id !== targetRef.current?.callId) return;
        if (!nativeRef.current) { await fallbackTo('peerjs', 'Native call setup was interrupted. Trying second method…'); return; }
        const offer = await nativeRef.current.createOffer();
        await nativeRef.current.setLocalDescription(offer);
        await sendToUser(targetRef.current?.peerId, 'call_offer', { call_id: targetRef.current?.callId, description: nativeRef.current.localDescription });
      })
      .on('broadcast', { event: 'call_offer' }, async ({ payload }: any) => {
        if (payload?.call_id !== targetRef.current?.callId || !nativeRef.current) return;
        const peer = nativeRef.current;
        await peer.setRemoteDescription(payload.description);
        for (const candidate of pendingIceRef.current.splice(0)) await peer.addIceCandidate(candidate);
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        await sendToUser(targetRef.current?.peerId, 'call_answer', { call_id: targetRef.current?.callId, description: peer.localDescription });
      })
      .on('broadcast', { event: 'call_answer' }, async ({ payload }: any) => {
        if (payload?.call_id !== targetRef.current?.callId || !nativeRef.current) return;
        await nativeRef.current.setRemoteDescription(payload.description);
        for (const candidate of pendingIceRef.current.splice(0)) await nativeRef.current.addIceCandidate(candidate);
      })
      .on('broadcast', { event: 'call_ice' }, async ({ payload }: any) => {
        if (payload?.call_id !== targetRef.current?.callId || !nativeRef.current) return;
        if (!nativeRef.current.remoteDescription) pendingIceRef.current.push(payload.candidate);
        else await nativeRef.current.addIceCandidate(payload.candidate);
      })
      .on('broadcast', { event: 'call_fallback' }, async ({ payload }: any) => {
        if (payload?.call_id !== targetRef.current?.callId) return;
        if (payload.transport === 'peerjs') {
          updateTransport('peerjs');
          clearMedia();
          setCallError(null);
        }
        if (payload.transport === 'jitsi') { updateTransport('jitsi'); clearMedia(); setCallError(null); updateState('connected'); }
      })
      .on('broadcast', { event: 'call_ended' }, () => { if (stateRef.current !== 'idle') endCall(false); })
      .subscribe();
    return () => { supabaseRef.current.removeChannel(channel); if (userChannelRef.current === channel) userChannelRef.current = null; };
  }, [clearMedia, endCall, fallbackTo, sendToUser, startRinging, updateState, updateTransport, userReady]);

  useEffect(() => {
    if (callState !== 'connected') { if (callState !== 'ended') setCallTimer(0); timerRef.current = 0; return; }
    const interval = setInterval(() => setCallTimer(value => { timerRef.current = value + 1; return value + 1; }), 1000);
    return () => clearInterval(interval);
  }, [callState]);

  useEffect(() => { if (callState !== 'idle' && target?.chatId && pathname !== `/messages/${target.chatId}`) setIsMinimized(true); }, [callState, pathname, target?.chatId]);

  const value = useMemo(() => ({ callState, callType, incomingCallType, callTimer, isMuted, isVideoOff, callError, target, transport, attachConversation, startCall, acceptCall, endCall }), [acceptCall, attachConversation, callError, callState, callTimer, callType, endCall, incomingCallType, isMuted, isVideoOff, startCall, target, transport]);
  return <CallContext.Provider value={value}>{children}<CallDock callState={callState} callType={callType} callTimer={callTimer} isMuted={isMuted} isVideoOff={isVideoOff} callError={callError} target={target} transport={transport} minimized={isMinimized} setMinimized={setIsMinimized} remoteVideoRef={remoteVideoRef} remoteAudioRef={remoteAudioRef} localVideoRef={localVideoRef} endCall={endCall} acceptCall={acceptCall} toggleMute={() => { const track = localStreamRef.current?.getAudioTracks()[0]; if (track) { track.enabled = !track.enabled; setIsMuted(!track.enabled); } }} toggleVideo={() => { const track = localStreamRef.current?.getVideoTracks()[0]; if (track) { track.enabled = !track.enabled; setIsVideoOff(!track.enabled); } }} /></CallContext.Provider>;
}

function CallDock({ callState, callType, callTimer, isMuted, isVideoOff, callError, target, transport, minimized, setMinimized, remoteVideoRef, remoteAudioRef, localVideoRef, endCall, acceptCall, toggleMute, toggleVideo }: any) {
  if (callState === 'idle' || !target) return null;
  const name = target.name || 'PrimeMart user';
  const time = `${Math.floor(callTimer / 60).toString().padStart(2, '0')}:${(callTimer % 60).toString().padStart(2, '0')}`;
  const roomName = target.roomName || `PrimeMart-${target.chatId}-${target.callId || 'call'}`;
  const meetingUrl = `https://meet.jit.si/${encodeURIComponent(roomName)}#config.prejoinPageEnabled=false&config.disableDeepLinking=true&config.startWithAudioMuted=false&config.startWithVideoMuted=${callType === 'audio' ? 'true' : 'false'}&interfaceConfig.SHOW_JITSI_WATERMARK=false&interfaceConfig.SHOW_WATERMARK_FOR_GUESTS=false`;
  if (minimized) return <div className="fixed bottom-5 right-4 z-[250] w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-xl"><div className="flex items-center gap-3"><SafeAvatar src={target.avatar} name={name} className="h-12 w-12 shrink-0 rounded-xl" /><button onClick={() => setMinimized(false)} className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-bold">{name}</p><p className="text-xs text-zinc-400">{callState === 'connected' ? `${time} · ${transport}` : callState === 'receiving' ? 'Incoming call' : 'Connecting…'}</p></button><button onClick={() => endCall(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500" aria-label="End call"><PhoneOff className="h-4 w-4" /></button></div></div>;
  return <div className="fixed inset-0 z-[250] flex items-center justify-center overflow-hidden bg-[#050912] p-0 text-white sm:p-4"><div className="relative flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-[#050912] shadow-2xl sm:h-[min(48rem,calc(100dvh-2rem))] sm:rounded-[2rem] sm:border sm:border-white/15"><div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent p-4"><div className="flex items-center gap-3"><SafeAvatar src={target.avatar} name={name} className="h-10 w-10 rounded-xl" /><div><p className="text-sm font-black">{name}</p><p className="text-xs text-white/60">{callState === 'connected' ? `${time} · ${transport}` : callState === 'receiving' ? `Incoming ${callType} call` : 'Connecting securely'}</p></div></div><button onClick={() => setMinimized(true)} className="rounded-xl bg-black/40 p-2 backdrop-blur" aria-label="Minimize call"><Minimize2 className="h-5 w-5" /></button></div>{transport === 'jitsi' && (callState === 'calling' || callState === 'connected') && <iframe title={`PrimeMart ${callType} fallback call`} src={meetingUrl} allow="camera; microphone; fullscreen; display-capture; autoplay" className="h-full w-full border-0" />}{transport !== 'jitsi' && <><audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />{callType === 'video' && <><video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 h-full w-full bg-black object-cover" /><video ref={localVideoRef} autoPlay playsInline muted className="absolute right-5 top-20 z-30 h-36 w-24 rounded-2xl border border-white/25 bg-zinc-900 object-cover shadow-2xl" /></>}{callType === 'audio' && <div className="flex flex-1 flex-col items-center justify-center"><SafeAvatar src={target.avatar} name={name} className="h-36 w-36 rounded-full border-4 border-emerald-400/60 text-3xl shadow-2xl" /><p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">{callState === 'connected' ? 'Connected' : callState === 'receiving' ? 'Incoming call' : 'Connecting'}</p><h2 className="mt-2 text-3xl font-black">{name}</h2></div>}</>}{callState === 'receiving' && <div className="absolute inset-x-5 bottom-28 z-40 rounded-3xl border border-white/15 bg-black/75 p-5 text-center shadow-2xl backdrop-blur-xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Incoming {callType === 'video' ? 'video' : 'voice'} call</p><p className="mt-2 text-lg font-black">{name} is calling you</p><div className="mt-5 flex justify-center gap-4"><button onClick={() => endCall(false)} className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500" aria-label="Decline call"><PhoneOff className="h-6 w-6" /></button><button onClick={acceptCall} className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500" aria-label="Accept call"><Phone className="h-6 w-6" /></button></div></div>}{callError && <div className="absolute left-1/2 top-20 z-40 -translate-x-1/2 rounded-full bg-red-500/90 px-4 py-2 text-xs font-bold">{callError}</div>}<div className="absolute bottom-5 left-1/2 z-40 flex -translate-x-1/2 gap-3"><button onClick={toggleMute} disabled={transport === 'jitsi'} className={cn('flex h-14 w-14 items-center justify-center rounded-full shadow-xl disabled:opacity-40', isMuted ? 'bg-white text-black' : 'bg-black/60 text-white')} aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}>{isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}</button><button onClick={() => endCall(true)} className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 shadow-xl" aria-label="End call"><PhoneOff className="h-6 w-6" /></button><button onClick={toggleVideo} disabled={transport === 'jitsi' || callType === 'audio'} className={cn('flex h-14 w-14 items-center justify-center rounded-full shadow-xl disabled:opacity-40', isVideoOff ? 'bg-white text-black' : 'bg-black/60 text-white')} aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}>{isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}</button></div></div></div>;
}
