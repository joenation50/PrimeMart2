'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { Maximize2, Mic, MicOff, Minimize2, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

type CallState = 'idle' | 'calling' | 'receiving' | 'connected' | 'ended';
type CallType = 'audio' | 'video';

type CallTarget = {
  chatId: string;
  peerId?: string | null;
  name?: string | null;
  avatar?: string | null;
  callId?: string | null;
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

/** Free TURN server – replace with your own credentials for production */
const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
};

export function useCall() {
  const context = useContext(CallContext);
  if (!context) throw new Error('useCall must be used inside CallProvider');
  return context;
}

function SafeAvatar({ src, name, className = '' }: { src?: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'P';
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 text-xl font-black text-white',
        className
      )}
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const supabaseRef = useRef(createBrowserSupabase());

  // Auth & signaling
  const currentUserRef = useRef<any>(null);
  const userChannelRef = useRef<any>(null);

  // WebRTC
  const nativeRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  // Call state
  const targetRef = useRef<CallTarget | null>(null);
  const stateRef = useRef<CallState>('idle');
  const typeRef = useRef<CallType>('audio');
  const timerRef = useRef(0);
  const ringRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // React state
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

  // -------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------
  const updateState = useCallback((next: CallState) => {
    stateRef.current = next;
    setCallState(next);
  }, []);

  const sendToUser = useCallback((userId: string | null | undefined, event: string, payload: any) => {
    if (!userId || !currentUserRef.current) return;
    const channel = supabaseRef.current.channel(`user_call_${userId}`);
    channel.send({
      type: 'broadcast',
      event,
      payload: { ...payload, sender_id: currentUserRef.current.id },
    });
    // Cleanup after a short delay to avoid leaks
    setTimeout(() => supabaseRef.current.removeChannel(channel), 1000);
  }, []);

  const clearMedia = useCallback(() => {
    nativeRef.current?.close();
    nativeRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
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
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 720;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.1, ctx.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } catch { /* ignore */ }
    };
    beep();
    ringRef.current = setInterval(beep, 1800);
  }, []);

  const stopRinging = useCallback(() => {
    if (ringRef.current) clearInterval(ringRef.current);
    ringRef.current = null;
    navigator.vibrate?.(0);
  }, []);

  const mediaConstraints = useCallback(
    (type: CallType): MediaStreamConstraints => ({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video:
        type === 'video'
          ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
          : false,
    }),
    []
  );

  const getLocalStream = useCallback(
    async (type: CallType) => {
      if (localStreamRef.current) return localStreamRef.current;
      console.log('[Call] Requesting media…');
      const stream = await navigator.mediaDevices.getUserMedia(mediaConstraints(type));
      console.log('[Call] Media granted');
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    },
    [mediaConstraints]
  );

  // -------------------------------------------------------------------
  // Create native RTCPeerConnection
  // -------------------------------------------------------------------
  const createNativePeer = useCallback(
    async (isCaller: boolean) => {
      const active = targetRef.current;
      const user = currentUserRef.current;
      if (!active?.peerId || !active.callId || !user) return false;

      try {
        const stream = await getLocalStream(typeRef.current);
        const peer = new RTCPeerConnection(ICE_SERVERS);
        nativeRef.current = peer;

        stream.getTracks().forEach((track) => peer.addTrack(track, stream));

        peer.ontrack = (event) => {
          console.log('[Call] Remote track received');
          const remote = event.streams[0];
          if (!remote) return;
          if (typeRef.current === 'video' && remoteVideoRef.current)
            remoteVideoRef.current.srcObject = remote;
          if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remote;
        };

        peer.onicecandidate = (event) => {
          if (event.candidate) {
            console.log('[Call] Sending ICE candidate');
            sendToUser(active.peerId, 'call_ice', {
              call_id: active.callId,
              candidate: event.candidate.toJSON(),
            });
          }
        };

        peer.onconnectionstatechange = () => {
          console.log('[Call] Connection state:', peer.connectionState);
          if (peer.connectionState === 'connected') {
            setCallError(null);
            updateState('connected');
          }
          if (peer.connectionState === 'failed' || peer.connectionState === 'disconnected') {
            setCallError('Connection failed. Check your network.');
          }
        };

        if (isCaller) {
          const offer = await peer.createOffer();
          await peer.setLocalDescription(offer);
          console.log('[Call] Sending offer');
          sendToUser(active.peerId, 'call_offer', {
            call_id: active.callId,
            description: peer.localDescription,
          });
        }

        return true;
      } catch (err) {
        console.error('[Call] Failed to create peer', err);
        setCallError('Could not start media. Check permissions.');
        return false;
      }
    },
    [getLocalStream, sendToUser, updateState]
  );

  // -------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------
  const startCall = useCallback(
    async (type: CallType) => {
      const user = currentUserRef.current;
      const active = targetRef.current;
      if (!user || !active?.peerId || stateRef.current !== 'idle') return;

      const callId = crypto.randomUUID();
      const nextTarget = { ...active, callId };
      targetRef.current = nextTarget;
      setTarget(nextTarget);
      typeRef.current = type;
      setCallType(type);
      setCallError(null);
      setIsMinimized(false);
      updateState('calling');

      console.log('[Call] Starting call', { callId, to: active.peerId });
      sendToUser(active.peerId, 'call_request', {
        call_id: callId,
        chat_id: active.chatId,
        type,
        peer_id: `primemart-${user.id}`,
        name: user.user_metadata?.name || user.email?.split('@')[0] || 'PrimeMart user',
        avatar: user.user_metadata?.avatar_url || null,
      });

      const ready = await createNativePeer(true);
      if (!ready) {
        setCallError('Could not start the call.');
        updateState('idle');
      }
    },
    [createNativePeer, sendToUser, updateState]
  );

  const acceptCall = useCallback(async () => {
    const active = targetRef.current;
    if (stateRef.current !== 'receiving' || !active?.peerId || !active.callId) return;

    stopRinging();
    setCallError(null);
    typeRef.current = incomingCallType;
    setCallType(incomingCallType);
    updateState('calling');

    console.log('[Call] Accepting call', { callId: active.callId });
    sendToUser(active.peerId, 'call_accepted', {
      call_id: active.callId,
      type: incomingCallType,
    });

    const ready = await createNativePeer(false);
    if (!ready) {
      setCallError('Could not accept the call.');
      updateState('idle');
    }
  }, [createNativePeer, incomingCallType, sendToUser, stopRinging, updateState]);

  const endCall = useCallback(
    async (notifyOther = true) => {
      const previous = stateRef.current;
      const active = targetRef.current;
      const previousType = typeRef.current;
      const previousTimer = timerRef.current;

      stopRinging();
      if (notifyOther && active?.peerId && active.callId) {
        sendToUser(active.peerId, 'call_ended', { call_id: active.callId });
      }

      clearMedia();

      if (currentUserRef.current && active && previous !== 'idle' && previous !== 'ended') {
        await supabaseRef.current.from('messages').insert({
          conversation_id: active.chatId,
          sender_id: currentUserRef.current.id,
          content: `${previousType === 'video' ? '📹 Video' : '📞 Voice'} call (${
            previousTimer ? `${Math.floor(previousTimer / 60)}m ${previousTimer % 60}s` : 'Missed'
          })`,
          message_type: 'system',
        });
      }

      timerRef.current = 0;
      setCallTimer(0);
      setIsMuted(false);
      setIsVideoOff(false);
      updateState('ended');
      setTimeout(() => {
        targetRef.current = null;
        setTarget(null);
        updateState('idle');
      }, 700);
    },
    [clearMedia, sendToUser, stopRinging, updateState]
  );

  const attachConversation = useCallback((nextTarget: CallTarget) => {
    if (stateRef.current !== 'idle') return;
    targetRef.current = nextTarget;
    setTarget(nextTarget);
  }, []);

  // -------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    supabaseRef.current.auth.getUser().then(({ data: { user } }) => {
      if (!cancelled) {
        currentUserRef.current = user;
        setUserReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persistent signaling channel
  useEffect(() => {
    if (!userReady || !currentUserRef.current) return;
    const user = currentUserRef.current;
    const channel = supabaseRef.current.channel(`user_call_${user.id}`);
    userChannelRef.current = channel;

    channel
      .on('broadcast', { event: 'call_request' }, ({ payload }: any) => {
        if (!payload?.sender_id || payload.sender_id === user.id) return;
        if (stateRef.current !== 'idle' || !payload.chat_id || !payload.call_id) return;

        console.log('[Call] Incoming call', payload);
        const nextTarget = {
          chatId: payload.chat_id,
          peerId: payload.sender_id,
          callId: payload.call_id,
          name: payload.name || 'PrimeMart user',
          avatar: payload.avatar || null,
        };
        targetRef.current = nextTarget;
        setTarget(nextTarget);
        typeRef.current = payload.type === 'video' ? 'video' : 'audio';
        setIncomingCallType(typeRef.current);
        setCallType(typeRef.current);
        setIsMinimized(false);
        updateState('receiving');
        startRinging();
      })
      .on('broadcast', { event: 'call_accepted' }, async ({ payload }: any) => {
        if (stateRef.current !== 'calling' || payload?.call_id !== targetRef.current?.callId) return;
        console.log('[Call] Call accepted, creating offer');
        if (!nativeRef.current) {
          setCallError('Call setup failed.');
          return;
        }
        const offer = await nativeRef.current.createOffer();
        await nativeRef.current.setLocalDescription(offer);
        sendToUser(targetRef.current?.peerId, 'call_offer', {
          call_id: targetRef.current?.callId,
          description: nativeRef.current.localDescription,
        });
      })
      .on('broadcast', { event: 'call_offer' }, async ({ payload }: any) => {
        if (payload?.call_id !== targetRef.current?.callId || !nativeRef.current) return;
        console.log('[Call] Received offer');
        const peer = nativeRef.current;
        await peer.setRemoteDescription(payload.description);
        // Drain queued ICE candidates
        for (const candidate of pendingIceRef.current.splice(0)) {
          await peer.addIceCandidate(candidate);
        }
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        sendToUser(targetRef.current?.peerId, 'call_answer', {
          call_id: targetRef.current?.callId,
          description: peer.localDescription,
        });
      })
      .on('broadcast', { event: 'call_answer' }, async ({ payload }: any) => {
        if (payload?.call_id !== targetRef.current?.callId || !nativeRef.current) return;
        console.log('[Call] Received answer');
        await nativeRef.current.setRemoteDescription(payload.description);
        for (const candidate of pendingIceRef.current.splice(0)) {
          await nativeRef.current.addIceCandidate(candidate);
        }
      })
      .on('broadcast', { event: 'call_ice' }, async ({ payload }: any) => {
        if (payload?.call_id !== targetRef.current?.callId || !nativeRef.current) return;
        if (!nativeRef.current.remoteDescription) {
          pendingIceRef.current.push(payload.candidate);
        } else {
          await nativeRef.current.addIceCandidate(payload.candidate);
        }
      })
      .on('broadcast', { event: 'call_ended' }, () => {
        if (stateRef.current !== 'idle') endCall(false);
      })
      .subscribe();

    return () => {
      supabaseRef.current.removeChannel(channel);
      if (userChannelRef.current === channel) userChannelRef.current = null;
    };
  }, [endCall, sendToUser, startRinging, updateState, userReady]);

  // Timer
  useEffect(() => {
    if (callState !== 'connected') {
      if (callState !== 'ended') setCallTimer(0);
      timerRef.current = 0;
      return;
    }
    const interval = setInterval(() => {
      setCallTimer((value) => {
        timerRef.current = value + 1;
        return value + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [callState]);

  // Auto‑minimize when leaving chat
  useEffect(() => {
    if (callState !== 'idle' && target?.chatId && pathname !== `/messages/${target.chatId}`) {
      setIsMinimized(true);
    }
  }, [callState, pathname, target?.chatId]);

  // -------------------------------------------------------------------
  // Context value
  // -------------------------------------------------------------------
  const value = useMemo(
    () => ({
      callState,
      callType,
      incomingCallType,
      callTimer,
      isMuted,
      isVideoOff,
      callError,
      target,
      attachConversation,
      startCall,
      acceptCall,
      endCall,
    }),
    [
      acceptCall,
      attachConversation,
      callError,
      callState,
      callTimer,
      callType,
      endCall,
      incomingCallType,
      isMuted,
      isVideoOff,
      startCall,
      target,
    ]
  );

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
        remoteAudioRef={remoteAudioRef}
        localVideoRef={localVideoRef}
        endCall={endCall}
        acceptCall={acceptCall}
        toggleMute={() => {
          const track = localStreamRef.current?.getAudioTracks()[0];
          if (track) {
            track.enabled = !track.enabled;
            setIsMuted(!track.enabled);
          }
        }}
        toggleVideo={() => {
          const track = localStreamRef.current?.getVideoTracks()[0];
          if (track) {
            track.enabled = !track.enabled;
            setIsVideoOff(!track.enabled);
          }
        }}
      />
    </CallContext.Provider>
  );
}

// -------------------------------------------------------------------
// Call UI (Dock)
// -------------------------------------------------------------------
function CallDock({
  callState,
  callType,
  callTimer,
  isMuted,
  isVideoOff,
  callError,
  target,
  minimized,
  setMinimized,
  remoteVideoRef,
  remoteAudioRef,
  localVideoRef,
  endCall,
  acceptCall,
  toggleMute,
  toggleVideo,
}: any) {
  if (callState === 'idle' || !target) return null;

  const name = target.name || 'PrimeMart user';
  const time = `${Math.floor(callTimer / 60)
    .toString()
    .padStart(2, '0')}:${(callTimer % 60).toString().padStart(2, '0')}`;

  // Minimised floating bubble
  if (minimized) {
    return (
      <div className="fixed bottom-5 right-4 z-[250] w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <SafeAvatar src={target.avatar} name={name} className="h-12 w-12 shrink-0 rounded-xl" />
          <button
            onClick={() => setMinimized(false)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-sm font-bold">{name}</p>
            <p className="text-xs text-zinc-400">
              {callState === 'connected'
                ? `${time}`
                : callState === 'receiving'
                ? 'Incoming call'
                : 'Connecting…'}
            </p>
          </button>
          <button
            onClick={() => endCall(true)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500"
            aria-label="End call"
          >
            <PhoneOff className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Full‑screen call UI
  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center overflow-hidden bg-[#050912] p-0 text-white sm:p-4">
      <div className="relative flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-[#050912] shadow-2xl sm:h-[min(48rem,calc(100dvh-2rem))] sm:rounded-[2rem] sm:border sm:border-white/15">
        {/* Header */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent p-4">
          <div className="flex items-center gap-3">
            <SafeAvatar src={target.avatar} name={name} className="h-10 w-10 rounded-xl" />
            <div>
              <p className="text-sm font-black">{name}</p>
              <p className="text-xs text-white/60">
                {callState === 'connected'
                  ? time
                  : callState === 'receiving'
                  ? `Incoming ${callType} call`
                  : 'Connecting securely'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setMinimized(true)}
            className="rounded-xl bg-black/40 p-2 backdrop-blur"
            aria-label="Minimize call"
          >
            <Minimize2 className="h-5 w-5" />
          </button>
        </div>

        {/* Remote audio (always) */}
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        {/* Video / audio visual */}
        {callType === 'video' ? (
          <>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="absolute inset-0 h-full w-full bg-black object-cover"
            />
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="absolute right-5 top-20 z-30 h-36 w-24 rounded-2xl border border-white/25 bg-zinc-900 object-cover shadow-2xl"
            />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center">
            <SafeAvatar
              src={target.avatar}
              name={name}
              className="h-36 w-36 rounded-full border-4 border-emerald-400/60 text-3xl shadow-2xl"
            />
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              {callState === 'connected'
                ? 'Connected'
                : callState === 'receiving'
                ? 'Incoming call'
                : 'Connecting'}
            </p>
            <h2 className="mt-2 text-3xl font-black">{name}</h2>
          </div>
        )}

        {/* Incoming call overlay */}
        {callState === 'receiving' && (
          <div className="absolute inset-x-5 bottom-28 z-40 rounded-3xl border border-white/15 bg-black/75 p-5 text-center shadow-2xl backdrop-blur-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              Incoming {callType === 'video' ? 'video' : 'voice'} call
            </p>
            <p className="mt-2 text-lg font-black">{name} is calling you</p>
            <div className="mt-5 flex justify-center gap-4">
              <button
                onClick={() => endCall(false)}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500"
                aria-label="Decline call"
              >
                <PhoneOff className="h-6 w-6" />
              </button>
              <button
                onClick={acceptCall}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500"
                aria-label="Accept call"
              >
                <Phone className="h-6 w-6" />
              </button>
            </div>
          </div>
        )}

        {/* Error banner */}
        {callError && (
          <div className="absolute left-1/2 top-20 z-40 -translate-x-1/2 rounded-full bg-red-500/90 px-4 py-2 text-xs font-bold">
            {callError}
          </div>
        )}

        {/* Controls */}
        <div className="absolute bottom-5 left-1/2 z-40 flex -translate-x-1/2 gap-3">
          <button
            onClick={toggleMute}
            className={cn(
              'flex h-14 w-14 items-center justify-center rounded-full shadow-xl',
              isMuted ? 'bg-white text-black' : 'bg-black/60 text-white'
            )}
            aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
          <button
            onClick={() => endCall(true)}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 shadow-xl"
            aria-label="End call"
          >
            <PhoneOff className="h-6 w-6" />
          </button>
          <button
            onClick={toggleVideo}
            disabled={callType === 'audio'}
            className={cn(
              'flex h-14 w-14 items-center justify-center rounded-full shadow-xl disabled:opacity-40',
              isVideoOff ? 'bg-white text-black' : 'bg-black/60 text-white'
            )}
            aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
          >
            {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}