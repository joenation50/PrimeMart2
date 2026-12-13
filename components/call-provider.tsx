'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Minimize2, Phone, PhoneOff } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

type CallState = 'idle' | 'calling' | 'receiving' | 'connected' | 'ended';
type CallType = 'audio' | 'video';

type CallTarget = {
  chatId: string;
  peerId?: string | null;
  name?: string | null;
  avatar?: string | null;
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
  const targetRef = useRef<CallTarget | null>(null);
  const timerRef = useRef(0);
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ringRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [target, setTarget] = useState<CallTarget | null>(null);
  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<CallType>('audio');
  const [incomingCallType, setIncomingCallType] = useState<CallType>('audio');
  const [callTimer, setCallTimer] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [userReady, setUserReady] = useState(false);

  const stateRef = useRef<CallState>('idle');
  const updateState = useCallback((next: CallState) => {
    stateRef.current = next;
    setCallState(next);
  }, []);

  const sendToUser = useCallback(async (userId: string | null | undefined, event: string, payload: any) => {
    if (!userId || !currentUserRef.current) return false;
    const channel = supabaseRef.current.channel(`user_call_${userId}`, { config: { broadcast: { self: false, ack: true } } });
    await new Promise<void>(resolve => channel.subscribe(() => resolve()));
    const result = await channel.send({ type: 'broadcast', event, payload: { ...payload, sender_id: currentUserRef.current.id } });
    await supabaseRef.current.removeChannel(channel);
    return !result;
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
      } catch { /* browser may require a prior gesture for audio */ }
    };
    beep();
    ringRef.current = setInterval(beep, 1800);
  }, []);

  const stopRinging = useCallback(() => {
    if (ringRef.current) clearInterval(ringRef.current);
    ringRef.current = null;
    navigator.vibrate?.(0);
  }, []);

  const endCall = useCallback(async (notifyOther = true) => {
    const previousState = stateRef.current;
    const activeTarget = targetRef.current;
    stopRinging();
    if (endTimerRef.current) clearTimeout(endTimerRef.current);
    if (notifyOther && activeTarget?.peerId) await sendToUser(activeTarget.peerId, 'call_ended', { chat_id: activeTarget.chatId, room_name: activeTarget.roomName });
    if (currentUserRef.current && activeTarget && previousState !== 'idle' && previousState !== 'ended') {
      await supabaseRef.current.from('messages').insert({
        conversation_id: activeTarget.chatId,
        sender_id: currentUserRef.current.id,
        content: `${callType === 'video' ? '📹 Video' : '📞 Voice'} call (${timerRef.current ? `${Math.floor(timerRef.current / 60)}m ${timerRef.current % 60}s` : 'Missed'})`,
        message_type: 'system',
      });
    }
    timerRef.current = 0;
    setCallTimer(0);
    setIsMuted(false);
    setIsVideoOff(false);
    updateState('ended');
    endTimerRef.current = setTimeout(() => {
      targetRef.current = null;
      setTarget(null);
      updateState('idle');
    }, 700);
  }, [callType, sendToUser, stopRinging, updateState]);

  const startCall = useCallback(async (type: CallType) => {
    const user = currentUserRef.current;
    const existing = targetRef.current;
    if (!user || !existing?.peerId || stateRef.current !== 'idle') return;
    setCallError(null);
    const roomName = `PrimeMart-${existing.chatId}-${crypto.randomUUID()}`;
    const nextTarget = { ...existing, roomName };
    targetRef.current = nextTarget;
    setTarget(nextTarget);
    setCallType(type);
    updateState('calling');
    setIsMinimized(false);
    const delivered = await sendToUser(existing.peerId, 'call_request', {
      chat_id: existing.chatId,
      room_name: roomName,
      type,
      name: user.user_metadata?.name || user.email?.split('@')[0] || 'PrimeMart user',
      avatar: user.user_metadata?.avatar_url || null,
    });
    if (!delivered) setCallError('The call invitation could not be sent. Please try again.');
  }, [sendToUser, updateState]);

  const acceptCall = useCallback(async () => {
    if (stateRef.current !== 'receiving' || !targetRef.current?.peerId) return;
    setCallError(null);
    stopRinging();
    setCallType(incomingCallType);
    updateState('connected');
    await sendToUser(targetRef.current.peerId, 'call_accepted', { chat_id: targetRef.current.chatId, room_name: targetRef.current.roomName });
  }, [incomingCallType, sendToUser, stopRinging, updateState]);

  const attachConversation = useCallback((nextTarget: CallTarget) => {
    if (stateRef.current !== 'idle') return;
    targetRef.current = nextTarget;
    setTarget(nextTarget);
  }, []);

  useEffect(() => {
    let cancelled = false;
    supabaseRef.current.auth.getUser().then(({ data: { user } }) => {
      if (!cancelled) { currentUserRef.current = user; setUserReady(true); }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!userReady || !currentUserRef.current) return;
    const user = currentUserRef.current;
    const channel = supabaseRef.current.channel(`user_call_${user.id}`, { config: { broadcast: { self: false, ack: true } } });
    userChannelRef.current = channel;
    channel
      .on('broadcast', { event: 'call_request' }, ({ payload }: any) => {
        if (!payload?.sender_id || payload.sender_id === user.id || stateRef.current !== 'idle' || !payload.chat_id || !payload.room_name) return;
        const nextTarget = { chatId: payload.chat_id, peerId: payload.sender_id, roomName: payload.room_name, name: payload.name || 'PrimeMart user', avatar: payload.avatar || null };
        targetRef.current = nextTarget;
        setTarget(nextTarget);
        setIncomingCallType(payload.type === 'video' ? 'video' : 'audio');
        setCallType(payload.type === 'video' ? 'video' : 'audio');
        setIsMinimized(false);
        updateState('receiving');
        startRinging();
      })
      .on('broadcast', { event: 'call_accepted' }, ({ payload }: any) => {
        if (stateRef.current !== 'calling' || payload?.room_name !== targetRef.current?.roomName) return;
        updateState('connected');
      })
      .on('broadcast', { event: 'call_ended' }, () => {
        if (stateRef.current !== 'idle') endCall(false);
      })
      .subscribe();
    return () => {
      supabaseRef.current.removeChannel(channel);
      if (userChannelRef.current === channel) userChannelRef.current = null;
    };
  }, [endCall, startRinging, updateState, userReady]);

  useEffect(() => {
    if (callState !== 'connected') {
      if (callState !== 'ended') setCallTimer(0);
      timerRef.current = 0;
      return;
    }
    const interval = setInterval(() => setCallTimer(value => { timerRef.current = value + 1; return value + 1; }), 1000);
    return () => clearInterval(interval);
  }, [callState]);

  useEffect(() => {
    if (callState !== 'idle' && target?.chatId && pathname !== `/messages/${target.chatId}`) setIsMinimized(true);
  }, [callState, pathname, target?.chatId]);

  const value = useMemo(() => ({ callState, callType, incomingCallType, callTimer, isMuted, isVideoOff, callError, target, attachConversation, startCall, acceptCall, endCall }), [acceptCall, attachConversation, callError, callState, callTimer, callType, endCall, incomingCallType, isMuted, isVideoOff, startCall, target]);

  return <CallContext.Provider value={value}>{children}<CallDock callState={callState} callType={callType} callTimer={callTimer} isMuted={isMuted} isVideoOff={isVideoOff} callError={callError} target={target} minimized={isMinimized} setMinimized={setIsMinimized} endCall={endCall} acceptCall={acceptCall} /></CallContext.Provider>;
}

function CallDock({ callState, callType, callTimer, isMuted, isVideoOff, callError, target, minimized, setMinimized, endCall, acceptCall, }: any) {
  if (callState === 'idle' || !target) return null;
  const name = target.name || 'PrimeMart user';
  const roomName = target.roomName || `PrimeMart-${target.chatId}`;
  const time = `${Math.floor(callTimer / 60).toString().padStart(2, '0')}:${(callTimer % 60).toString().padStart(2, '0')}`;
  const meetingUrl = `https://meet.jit.si/${encodeURIComponent(roomName)}#config.prejoinPageEnabled=false&config.disableDeepLinking=true&config.startWithAudioMuted=false&config.startWithVideoMuted=${callType === 'audio' ? 'true' : 'false'}&interfaceConfig.SHOW_JITSI_WATERMARK=false&interfaceConfig.SHOW_WATERMARK_FOR_GUESTS=false`;

  if (minimized) return <div className="fixed bottom-5 right-4 z-[250] w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-xl sm:bottom-6 sm:right-6"><div className="flex items-center gap-3"><SafeAvatar src={target.avatar} name={name} className="h-12 w-12 shrink-0 rounded-xl" /><button onClick={() => setMinimized(false)} className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-bold">{name}</p><p className="text-xs text-zinc-400">{callState === 'connected' ? time : callState === 'receiving' ? 'Incoming call' : 'Calling…'}</p></button><button onClick={() => endCall(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500" aria-label="End call"><PhoneOff className="h-4 w-4" /></button></div></div>;

  return <div className="fixed inset-0 z-[250] flex items-center justify-center bg-[#050912] p-0 text-white sm:p-4"><div className="relative flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-[#050912] shadow-2xl sm:h-[min(48rem,calc(100dvh-2rem))] sm:rounded-[2rem] sm:border sm:border-white/15"><div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent p-4"><div className="flex items-center gap-3"><SafeAvatar src={target.avatar} name={name} className="h-10 w-10 rounded-xl" /><div><p className="text-sm font-black">{name}</p><p className="text-xs text-white/60">{callState === 'connected' ? time : callState === 'receiving' ? `Incoming ${callType} call` : 'Connecting securely'}</p></div></div><button onClick={() => setMinimized(true)} className="rounded-xl bg-black/40 p-2 backdrop-blur" aria-label="Minimize call"><Minimize2 className="h-5 w-5" /></button></div>{(callState === 'calling' || callState === 'connected') && <iframe title={`PrimeMart ${callType} call`} src={meetingUrl} allow="camera; microphone; fullscreen; display-capture; autoplay" className="h-full w-full border-0" />}{callState === 'receiving' && <div className="flex flex-1 flex-col items-center justify-center bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.18),transparent_45%)] p-6 text-center"><SafeAvatar src={target.avatar} name={name} className="h-36 w-36 rounded-full border-4 border-emerald-400/60 text-3xl shadow-2xl" /><p className="mt-6 text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">Incoming {callType} call</p><h2 className="mt-2 text-3xl font-black">{name}</h2><p className="mt-2 text-sm text-white/60">This call opens securely inside PrimeMart.</p><div className="mt-8 flex gap-5"><button onClick={() => endCall(false)} className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 shadow-xl shadow-red-500/30" aria-label="Decline call"><PhoneOff className="h-7 w-7" /></button><button onClick={acceptCall} className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 shadow-xl shadow-emerald-500/30" aria-label="Accept call"><Phone className="h-7 w-7" /></button></div></div>}{callError && <div className="absolute bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-full bg-red-500/90 px-4 py-2 text-xs font-bold">{callError}</div>}<div className="absolute bottom-4 right-4 z-30"><button onClick={() => endCall(true)} className="rounded-full bg-red-500 p-3 shadow-xl" aria-label="End call"><PhoneOff className="h-5 w-5" /></button></div></div></div>;
}
