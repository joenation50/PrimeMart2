'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Maximize2, Mic, MicOff, Minimize2, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

type CallState = 'idle' | 'calling' | 'receiving' | 'connected' | 'ended';
type CallType = 'audio' | 'video';

type CallTarget = {
  chatId: string;
  peerId?: string | null;
  name?: string | null;
  avatar?: string | null;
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
  attachConversation: (target: CallTarget) => void;
  startCall: (type: CallType) => Promise<void>;
  acceptCall: () => Promise<void>;
  endCall: (notifyOther?: boolean) => Promise<void>;
};

const CallContext = createContext<CallContextValue | null>(null);

export function useCall() {
  const context = useContext(CallContext);
  if (!context) throw new Error('useCall must be used inside CallProvider');
  return context;
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const supabaseRef = useRef(createBrowserSupabase());
  const currentUserRef = useRef<any>(null);
  const channelRef = useRef<any>(null);
  const userChannelRef = useRef<any>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const stateRef = useRef<CallState>('idle');
  const typeRef = useRef<CallType>('audio');
  const timerRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ringTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectionLossRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetRef = useRef<CallTarget | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);

  const [target, setTarget] = useState<CallTarget | null>(null);
  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<CallType>('audio');
  const [incomingCallType, setIncomingCallType] = useState<CallType>('audio');
  const [callTimer, setCallTimer] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [channelReady, setChannelReady] = useState(false);
  const [userReady, setUserReady] = useState(false);

  const updateState = useCallback((next: CallState) => {
    stateRef.current = next;
    setCallState(next);
  }, []);

  const clearTimeoutRef = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  }, []);

  const stopRinging = useCallback(() => {
    if (ringTimeoutRef.current) clearTimeout(ringTimeoutRef.current);
    ringTimeoutRef.current = null;
  }, []);

  const startRinging = useCallback(() => {
    try {
      navigator.vibrate?.([180, 100, 180, 100, 450]);
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const playBeep = (delay: number) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.frequency.value = 720;
        gain.gain.setValueAtTime(0.0001, context.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay + 0.2);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(context.currentTime + delay);
        oscillator.stop(context.currentTime + delay + 0.24);
      };
      playBeep(0);
      playBeep(0.35);
      ringTimeoutRef.current = setTimeout(() => context.close().catch(() => undefined), 1000);
    } catch {
      // Some browsers block sound until a user gesture has occurred.
    }
  }, []);

  const displayName = target?.name || 'PrimeMart user';
  const endCall = useCallback(async (notifyOther = true) => {
    const previousState = stateRef.current;
    const previousType = typeRef.current;
    const previousTimer = timerRef.current;
    const activeTarget = targetRef.current;
    const user = currentUserRef.current;

    clearTimeoutRef();
    stopRinging();
    if (connectionLossRef.current) clearTimeout(connectionLossRef.current);
    connectionLossRef.current = null;
    if (notifyOther && channelRef.current && user) {
      await channelRef.current.send({ type: 'broadcast', event: 'call_ended', payload: { sender_id: user.id } });
    }

    peerRef.current?.close();
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    pendingIceRef.current = [];
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    setIsMuted(false);
    setIsVideoOff(false);

    if (user && activeTarget && previousState !== 'idle' && previousState !== 'ended') {
      const duration = previousTimer > 0 ? `${Math.floor(previousTimer / 60)}m ${previousTimer % 60}s` : 'Missed';
      await supabaseRef.current.from('messages').insert({
        conversation_id: activeTarget.chatId,
        sender_id: user.id,
        content: `${previousType === 'video' ? '📹 Video' : '📞 Voice'} call (${duration})`,
        message_type: 'system',
      });
    }

    updateState('ended');
    setTimeout(() => updateState('idle'), 1200);
  }, [clearTimeoutRef, stopRinging, updateState]);

  const setupPeer = useCallback(async (type: CallType) => {
    const user = currentUserRef.current;
    if (!user || !channelRef.current || !navigator.mediaDevices?.getUserMedia) {
      setCallError('Camera and microphone calls are not supported in this browser.');
      return false;
    }

    peerRef.current?.close();
    pendingIceRef.current = [];
    const peer = new RTCPeerConnection(ICE_SERVERS);
    peerRef.current = peer;

    peer.onicecandidate = event => {
      if (event.candidate) {
        channelRef.current?.send({
          type: 'broadcast',
          event: 'ice_candidate',
          payload: { candidate: event.candidate.toJSON(), sender_id: user.id },
        });
      }
    };
    peer.ontrack = event => {
      const [stream] = event.streams;
      if (remoteVideoRef.current && stream) {
        remoteVideoRef.current.srcObject = stream;
        remoteVideoRef.current.play().catch(() => undefined);
      }
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') {
        if (connectionLossRef.current) clearTimeout(connectionLossRef.current);
        connectionLossRef.current = null;
        updateState('connected');
      }
      if (peer.connectionState === 'failed' && stateRef.current !== 'idle' && stateRef.current !== 'ended') {
        setCallError('The call connection was lost.');
        endCall(false);
      }
    };
    peer.oniceconnectionstatechange = () => {
      if (peer.iceConnectionState === 'connected' || peer.iceConnectionState === 'completed') {
        if (connectionLossRef.current) clearTimeout(connectionLossRef.current);
        connectionLossRef.current = null;
      }
      if ((peer.iceConnectionState === 'disconnected' || peer.iceConnectionState === 'failed') && stateRef.current !== 'idle' && stateRef.current !== 'ended') {
        if (connectionLossRef.current) clearTimeout(connectionLossRef.current);
        connectionLossRef.current = setTimeout(() => {
          if (stateRef.current !== 'idle' && stateRef.current !== 'ended') {
            setCallError('This network could not maintain the call.');
            endCall(false);
          }
        }, 10000);
      }
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: type === 'video', audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      stream.getTracks().forEach(track => peer.addTrack(track, stream));
      return true;
    } catch {
      setCallError('Allow camera and microphone access to make calls.');
      peer.close();
      peerRef.current = null;
      updateState('idle');
      return false;
    }
  }, [endCall, updateState]);

  const startCall = useCallback(async (type: CallType) => {
    if (!currentUserRef.current || !channelReady || stateRef.current !== 'idle') return;
    setCallError(null);
    stopRinging();
    typeRef.current = type;
    setCallType(type);
    setIsMinimized(false);
    updateState('calling');
    const ready = await setupPeer(type);
    if (!ready) return;
    const requestPayload = {
      sender_id: currentUserRef.current.id,
      type,
      chat_id: targetRef.current?.chatId,
      name: currentUserRef.current.user_metadata?.name || currentUserRef.current.email?.split('@')[0] || 'PrimeMart user',
      avatar: null,
    };
    await channelRef.current?.send({ type: 'broadcast', event: 'call_request', payload: requestPayload });
    if (targetRef.current?.peerId) {
      const direct = supabaseRef.current.channel(`user_call_${targetRef.current.peerId}`, { config: { broadcast: { self: false, ack: true } } });
      await new Promise<void>(resolve => direct.subscribe(() => resolve()));
      await direct.send({ type: 'broadcast', event: 'call_request', payload: requestPayload });
      await supabaseRef.current.removeChannel(direct);
    }
    clearTimeoutRef();
    timeoutRef.current = setTimeout(() => {
      if (stateRef.current === 'calling') endCall(true);
    }, 30000);
  }, [channelReady, clearTimeoutRef, endCall, setupPeer, updateState]);

  const acceptCall = useCallback(async () => {
    if (!channelReady || stateRef.current !== 'receiving') return;
    setCallError(null);
    stopRinging();
    const type = incomingCallType;
    typeRef.current = type;
    setCallType(type);
    setIsMinimized(false);
    updateState('calling');
    const ready = await setupPeer(type);
    if (ready) await channelRef.current?.send({ type: 'broadcast', event: 'call_accepted', payload: { sender_id: currentUserRef.current?.id } });
  }, [channelReady, incomingCallType, setupPeer, stopRinging, updateState]);

  const attachConversation = useCallback((nextTarget: CallTarget) => {
    if (stateRef.current !== 'idle') return;
    targetRef.current = nextTarget;
    setTarget(nextTarget);
  }, []);

  useEffect(() => {
    let cancelled = false;
    supabaseRef.current.auth.getUser().then(({ data: { user } }) => {
      if (!cancelled) {
        currentUserRef.current = user;
        setUserReady(true);
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (callState !== 'idle' && target?.chatId && pathname !== `/messages/${target.chatId}`) {
      setIsMinimized(true);
    }
  }, [callState, pathname, target?.chatId]);

  useEffect(() => {
    if (callState !== 'connected') {
      if (callState !== 'ended') setCallTimer(0);
      timerRef.current = 0;
      return;
    }
    const interval = setInterval(() => {
      setCallTimer(value => {
        timerRef.current = value + 1;
        return value + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [callState]);

  useEffect(() => {
    const user = currentUserRef.current;
    const activeTarget = targetRef.current;
    if (!user || !activeTarget?.chatId) return;
    const channel = supabaseRef.current.channel(`call_${activeTarget.chatId}`, { config: { broadcast: { self: false, ack: true } } });
    channelRef.current = channel;
    channel
      .on('broadcast', { event: 'call_request' }, ({ payload }: any) => {
        if (payload.sender_id === user.id || stateRef.current !== 'idle') return;
        const type = payload.type === 'video' ? 'video' : 'audio';
        typeRef.current = type;
        setIncomingCallType(type);
        updateState('receiving');
        setIsMinimized(false);
      })
      .on('broadcast', { event: 'call_accepted' }, async () => {
        if (stateRef.current !== 'calling' || !peerRef.current) return;
        const offer = await peerRef.current.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
        await peerRef.current.setLocalDescription(offer);
        await channel.send({ type: 'broadcast', event: 'webrtc_offer', payload: { sdp: offer, sender_id: user.id } });
      })
      .on('broadcast', { event: 'webrtc_offer' }, async ({ payload }: any) => {
        if (payload.sender_id === user.id || !peerRef.current) return;
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        for (const candidate of pendingIceRef.current.splice(0)) await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        const answer = await peerRef.current.createAnswer();
        await peerRef.current.setLocalDescription(answer);
        await channel.send({ type: 'broadcast', event: 'webrtc_answer', payload: { sdp: answer, sender_id: user.id } });
      })
      .on('broadcast', { event: 'webrtc_answer' }, async ({ payload }: any) => {
        if (payload.sender_id === user.id || !peerRef.current) return;
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        for (const candidate of pendingIceRef.current.splice(0)) await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      })
      .on('broadcast', { event: 'ice_candidate' }, async ({ payload }: any) => {
        if (payload.sender_id === user.id || !peerRef.current) return;
        if (!peerRef.current.remoteDescription) {
          pendingIceRef.current.push(payload.candidate);
          return;
        }
        await peerRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
      })
      .on('broadcast', { event: 'call_ended' }, () => endCall(false))
      .subscribe(status => setChannelReady(status === 'SUBSCRIBED'));

    return () => {
      supabaseRef.current.removeChannel(channel);
      if (channelRef.current === channel) {
        channelRef.current = null;
        setChannelReady(false);
      }
    };
  }, [endCall, target?.chatId, updateState, userReady]);

  useEffect(() => {
    const user = currentUserRef.current;
    if (!userReady || !user) return;
    const channel = supabaseRef.current.channel(`user_call_${user.id}`, { config: { broadcast: { self: false, ack: true } } });
    userChannelRef.current = channel;
    channel
      .on('broadcast', { event: 'call_request' }, ({ payload }: any) => {
        if (!payload?.sender_id || payload.sender_id === user.id || stateRef.current !== 'idle' || !payload.chat_id) return;
        const type = payload.type === 'video' ? 'video' : 'audio';
        const nextTarget: CallTarget = {
          chatId: payload.chat_id,
          peerId: payload.sender_id,
          name: payload.name || 'PrimeMart user',
          avatar: payload.avatar || null,
        };
        targetRef.current = nextTarget;
        setTarget(nextTarget);
        typeRef.current = type;
        setIncomingCallType(type);
        setCallType(type);
        setIsMinimized(false);
        updateState('receiving');
        startRinging();
      })
      .subscribe();
    return () => {
      supabaseRef.current.removeChannel(channel);
      if (userChannelRef.current === channel) userChannelRef.current = null;
    };
  }, [startRinging, updateState, userReady]);

  const value = useMemo(() => ({ callState, callType, incomingCallType, callTimer, isMuted, isVideoOff, callError, target, attachConversation, startCall, acceptCall, endCall }), [acceptCall, attachConversation, callError, callState, callTimer, callType, endCall, incomingCallType, isMuted, isVideoOff, startCall, target]);

  return (
    <CallContext.Provider value={value}>
      {children}
      <CallDock
        callState={callState}
        callType={callType}
        callTimer={callTimer}
        isMuted={isMuted}
        isVideoOff={isVideoOff}
        callError={callError}
        target={target}
        minimized={isMinimized}
        setMinimized={setIsMinimized}
        remoteVideoRef={remoteVideoRef}
        localVideoRef={localVideoRef}
        endCall={endCall}
        acceptCall={acceptCall}
        toggleMute={() => {
          const track = localStreamRef.current?.getAudioTracks()[0];
          if (!track) return;
          track.enabled = !track.enabled;
          setIsMuted(!track.enabled);
        }}
        toggleVideo={() => {
          const track = localStreamRef.current?.getVideoTracks()[0];
          if (!track) return;
          track.enabled = !track.enabled;
          setIsVideoOff(!track.enabled);
        }}
      />
    </CallContext.Provider>
  );
}

function SafeAvatar({ src, name, className = '' }: { src?: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'P';
  return <div className={cn('relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 text-xl font-black text-white', className)}>{src && !failed ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setFailed(true)} /> : <span>{initials}</span>}</div>;
}

function CallDock({ callState, callType, callTimer, isMuted, isVideoOff, callError, target, minimized, setMinimized, remoteVideoRef, localVideoRef, endCall, acceptCall, toggleMute, toggleVideo }: any) {
  if (callState === 'idle' || !target) return null;
  const name = target.name || 'PrimeMart user';
  const avatar = target.avatar || null;
  const time = `${Math.floor(callTimer / 60).toString().padStart(2, '0')}:${(callTimer % 60).toString().padStart(2, '0')}`;

  if (minimized) {
    return (
      <div className="fixed bottom-5 right-4 z-[250] w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl ring-1 ring-black/20 backdrop-blur-xl sm:bottom-6 sm:right-6">
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
            {callType === 'video' ? <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" /> : <SafeAvatar src={avatar} name={name} className="h-full w-full" />}
            <span className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
          </div>
          <button onClick={() => setMinimized(false)} className="min-w-0 flex-1 text-left">
            <p className="truncate text-sm font-bold">{name}</p>
            <p className="text-xs text-zinc-400">{callState === 'connected' ? time : 'Connecting…'}</p>
          </button>
          <button onClick={() => endCall(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500 text-white transition hover:bg-red-600 active:scale-90" aria-label="End call"><PhoneOff className="h-4 w-4" /></button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center overflow-hidden bg-[#08090b] p-4 backdrop-blur-xl">
      <div className="relative flex h-[min(44rem,calc(100vh-2rem))] w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] border border-white/15 bg-[#08090b] text-white shadow-2xl ring-1 ring-white/5">
        {callType === 'video' && <video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 h-full w-full object-cover" />}
        {callType === 'video' && callState !== 'connected' && <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#111827] via-[#0b1220] to-[#08090b]"><SafeAvatar src={avatar} name={name} className="h-32 w-32 rounded-full border-4 border-emerald-400/60 text-3xl shadow-2xl shadow-emerald-500/20" /><div className="text-center"><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">{callState === 'receiving' ? 'Incoming video call' : 'Connecting securely'}</p><p className="mt-2 text-xl font-black">{name}</p></div></div>}
        {callType === 'video' && <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80" />}
        {callType === 'audio' && <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-5"><div className="relative h-36 w-36 overflow-hidden rounded-full border-4 border-emerald-400/60 bg-white/10 p-1 shadow-2xl shadow-emerald-500/20"><SafeAvatar src={avatar} name={name} className="h-full w-full rounded-full" /></div><div className="text-center"><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">{callState === 'connected' ? 'Connected' : callState === 'receiving' ? 'Incoming call' : 'Calling'}</p><h2 className="mt-2 text-3xl font-black tracking-tight">{name}</h2><p className="mt-2 text-sm text-zinc-400">{callState === 'connected' ? time : callState === 'receiving' ? 'Answer to connect' : 'Waiting for them to answer…'}</p></div></div>}
        {callType === 'video' && <div className="relative z-20 flex items-center justify-between p-5"><span className="rounded-full bg-black/40 px-3 py-2 text-xs font-bold backdrop-blur-xl">{callState === 'connected' ? time : 'Connecting…'}</span><span className="max-w-[50%] truncate rounded-full bg-black/40 px-3 py-2 text-xs font-bold backdrop-blur-xl">{name}</span></div>}
        {callType === 'video' && <video ref={localVideoRef} autoPlay playsInline muted className="absolute right-5 top-16 z-30 h-36 w-24 rounded-2xl border border-white/25 bg-zinc-900 object-cover shadow-2xl sm:h-44 sm:w-32" />}
        {callError && <div className="absolute left-1/2 top-5 z-40 -translate-x-1/2 rounded-full bg-red-500/20 px-4 py-2 text-xs font-semibold text-red-100 backdrop-blur-xl">{callError}</div>}
        {callState === 'receiving' && <div className="absolute inset-x-5 bottom-28 z-40 rounded-3xl border border-white/15 bg-black/70 p-5 text-center shadow-2xl backdrop-blur-xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Incoming {callType === 'video' ? 'video' : 'voice'} call</p><p className="mt-2 text-lg font-black">{name} is calling you</p><div className="mt-5 flex justify-center gap-4"><button onClick={() => endCall(false)} className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg shadow-red-500/30" aria-label="Decline call"><PhoneOff className="h-6 w-6" /></button><button onClick={acceptCall} className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30" aria-label="Accept call"><Phone className="h-6 w-6" /></button></div></div>}
        <div className="relative z-30 mt-auto flex items-center justify-center gap-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-8"><button onClick={toggleMute} className={cn('flex h-14 w-14 items-center justify-center rounded-full border transition active:scale-90', isMuted ? 'bg-white text-black' : 'border-white/10 bg-black/45 text-white backdrop-blur-xl')} aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}>{isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}</button><button onClick={() => endCall(true)} className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 shadow-xl shadow-red-500/30 transition hover:bg-red-600 active:scale-90" aria-label="End call"><PhoneOff className="h-7 w-7" /></button><button onClick={toggleVideo} disabled={callType === 'audio'} className={cn('flex h-14 w-14 items-center justify-center rounded-full border transition active:scale-90 disabled:opacity-40', isVideoOff ? 'bg-white text-black' : 'border-white/10 bg-black/45 text-white backdrop-blur-xl')} aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}>{isVideoOff ? <VideoOff className="h-6 w-6" /> : <Video className="h-6 w-6" />}</button><button onClick={() => setMinimized(true)} className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-black/45 text-white backdrop-blur-xl transition hover:bg-white/15 active:scale-90" aria-label="Minimize call"><Minimize2 className="h-5 w-5" /></button></div>
      </div>
    </div>
  );
}
