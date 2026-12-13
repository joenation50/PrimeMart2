'use client';

import { useEffect, useState, useRef } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useParams, useRouter } from 'next/navigation';
import { 
  Loader2, ArrowLeft, Send, Package, Check, CheckCheck, Image as ImageIcon, 
  Mic, StopCircle, Smile, X, ChevronDown, Phone, Video, MoreVertical, CornerDownRight,
  ShieldAlert, Trash2, UserCircle, PhoneCall, Play, Pause, Clock
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { useCall } from '@/components/call-provider';

const EMOJIS = ['❤️', '😂', '😮', '😢', '👍', '🔥', '💯', '🙏', '🎉', '😍', '😡', '👏'];

function ChatAvatar({ src, name }: { src?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'P';
  return <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 text-sm font-black text-white">{src && !failed ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setFailed(true)} /> : <span>{initials}</span>}</div>;
}

// --- BULLETPROOF VOICE NOTE PLAYER ---
function VoiceNotePlayer({ src, isMe }: { src: string; isMe: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  // Fixes the iOS/Safari "Infinity:NaN" bug
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const setAudioDuration = () => {
      if (audio.duration !== Infinity && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      } else {
        audio.currentTime = Number.MAX_SAFE_INTEGER;
        setTimeout(() => {
          audio.currentTime = 0;
          if (audio.duration !== Infinity && !isNaN(audio.duration)) setDuration(audio.duration);
        }, 50);
      }
    };

    audio.addEventListener('loadedmetadata', setAudioDuration);
    audio.addEventListener('durationchange', setAudioDuration);
    
    return () => {
      audio.removeEventListener('loadedmetadata', setAudioDuration);
      audio.removeEventListener('durationchange', setAudioDuration);
    };
  }, [src]);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        document.querySelectorAll('audio').forEach(a => { if (a !== audioRef.current) a.pause(); });
        audioRef.current.play().catch(e => console.error("Playback failed:", e));
      }
      setIsPlaying(!isPlaying);
    }
  };

  const formatTime = (time: number) => {
    if (!time || isNaN(time) || time === Infinity) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bars = [30, 50, 80, 40, 90, 60, 30, 70, 50, 100, 40, 60, 80, 30, 50, 90, 40, 70];

  return (
    <div className={cn("flex items-center gap-3 min-w-[240px] w-full max-w-[300px] rounded-2xl p-2 my-1", isMe ? "bg-black/20" : "bg-black/5 dark:bg-white/5")}>
      <button onClick={togglePlay} className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-sm hover:scale-105 transition-transform", isMe ? "bg-white text-emerald-600" : "bg-emerald-500 text-white")}>
        {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
      </button>
      
      <div className="flex flex-1 flex-col gap-1 overflow-hidden">
        <div className="flex items-center gap-[2px] h-8 cursor-pointer relative" onClick={(e) => {
          if (!audioRef.current || !duration) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const percent = (e.clientX - rect.left) / rect.width;
          audioRef.current.currentTime = percent * duration;
          setCurrentTime(percent * duration);
        }}>
          {bars.map((height, i) => {
            const barPercent = (i / bars.length) * 100;
            const isPlayed = barPercent <= progress;
            return (
              <div key={i} className="flex-1 flex items-center justify-center h-full">
                <div className={cn("w-full rounded-full transition-all duration-150", isPlayed ? (isMe ? 'bg-white' : 'bg-emerald-500') : (isMe ? 'bg-white/30' : 'bg-slate-300 dark:bg-slate-600'))} style={{ height: `${height}%` }} />
              </div>
            );
          })}
        </div>
        
        <div className={cn("flex justify-between text-[10px] font-bold tracking-wider", isMe ? "text-white/80" : "text-slate-500")}>
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <audio 
        ref={audioRef} 
        src={src} 
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)} 
        onEnded={() => setIsPlaying(false)} 
        preload="metadata"
        className="hidden" 
      />
    </div>
  );
}

export default function ChatRoomPage() {
  const params = useParams();
  const router = useRouter();
  const chatId = params.id as string;

  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [chatDetails, setChatDetails] = useState<any>(null);
  const [otherUser, setOtherUser] = useState<any>(null);

  const [newMessage, setNewMessage] = useState('');
  const [replyTo, setReplyTo] = useState<any>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isOtherOnline, setIsOtherOnline] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardRecordingRef = useRef(false);
  
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const { callState, attachConversation, startCall } = useCall();

  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const chatChannelRef = useRef<any>(null);

  useEffect(() => {
    async function initChat() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setCurrentUser(user);

      const { data: chat } = await supabase.from('conversations').select(`*, buyer:buyer_id(id, name, role, store_slug, seller_code, last_active_at, seller_profiles(business_name, logo_url)), seller:seller_id(id, name, role, store_slug, seller_code, last_active_at, seller_profiles(business_name, logo_url)), listing:listing_id(id, title, price, images)`).eq('id', chatId).single();
      
      if (!chat) { router.replace('/messages'); return; }
      setChatDetails(chat);
      
      const other = chat.buyer_id === user.id ? chat.seller : chat.buyer;
      setOtherUser(other);
      
      if (other.last_active_at) setIsOtherOnline((new Date().getTime() - new Date(other.last_active_at).getTime()) < 5 * 60 * 1000);

      const { data: msgs } = await supabase.from('messages').select('*').eq('conversation_id', chatId).order('created_at', { ascending: true });
      setMessages((msgs || []) as any[]);
      setLoading(false);

      await supabase.from('messages').update({ is_read: true }).eq('conversation_id', chatId).neq('sender_id', user.id);

      chatChannelRef.current = supabase.channel(`room_${chatId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${chatId}` }, (payload) => {
          setMessages(prev => {
            const filtered = prev.filter(m => !m.isOptimistic || m.content !== payload.new.content);
            return [...filtered, payload.new];
          });
          if (payload.new.sender_id !== user.id) supabase.from('messages').update({ is_read: true }).eq('id', payload.new.id);
        })
        .on('broadcast', { event: 'typing' }, (payload) => {
          if (payload.payload.user_id !== user.id) setIsOtherTyping(payload.payload.is_typing);
        })
        .subscribe();
    }
    initChat();

    return () => {
      const supabase = createBrowserSupabase();
      if (chatChannelRef.current) supabase.removeChannel(chatChannelRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [chatId, router]);

  useEffect(() => {
    if (!otherUser) return;
    const profile = Array.isArray(otherUser.seller_profiles) ? otherUser.seller_profiles[0] : otherUser.seller_profiles;
    attachConversation({ chatId, peerId: otherUser.id, name: profile?.business_name || otherUser.name || 'User', avatar: profile?.logo_url || null });
  }, [attachConversation, chatId, otherUser]);

  useEffect(() => { 
    if (!showScrollBottom && callState === 'idle') bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); 
  }, [messages, showScrollBottom, callState, isOtherTyping]);

  function handleScroll() {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    setShowScrollBottom(scrollHeight - scrollTop - clientHeight > 200);
  }

  function handleTyping() {
    if (!chatChannelRef.current || !currentUser) return;
    chatChannelRef.current.send({ type: 'broadcast', event: 'typing', payload: { user_id: currentUser.id, is_typing: true } });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      chatChannelRef.current.send({ type: 'broadcast', event: 'typing', payload: { user_id: currentUser.id, is_typing: false } });
    }, 2000);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!newMessage.trim()) return;
    
    const text = newMessage.trim();
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = { id: tempId, conversation_id: chatId, sender_id: currentUser.id, content: text, created_at: new Date().toISOString(), isOptimistic: true, reply_to_id: replyTo?.id || null };
    
    setMessages(prev => [...prev, optimisticMsg]);
    setNewMessage(''); setReplyTo(null); setShowEmoji(false);
    
    const supabase = createBrowserSupabase();
    await supabase.from('messages').insert({ conversation_id: chatId, sender_id: currentUser.id, content: text, reply_to_id: replyTo?.id || null });
  }

  function chooseAudioMimeType() { 
    if (typeof MediaRecorder === 'undefined') return '';
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    for (const t of types) { if (MediaRecorder.isTypeSupported(t)) return t; }
    return ''; 
  }

  async function startVoiceRecording() {
    if (isRecording || uploading) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = chooseAudioMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recordingChunksRef.current = []; discardRecordingRef.current = false; recordingStreamRef.current = stream; mediaRecorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size > 0) recordingChunksRef.current.push(event.data); };
      recorder.start(250); setRecordingSeconds(0); setIsRecording(true);
      recordingTimerRef.current = setInterval(() => setRecordingSeconds(value => value + 1), 1000);
    } catch { alert('Please allow microphone access.'); }
  }

  function stopVoiceRecording() {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    recorder.onstop = async () => {
      const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      recordingStreamRef.current?.getTracks().forEach(track => track.stop());
      recordingStreamRef.current = null; mediaRecorderRef.current = null; setIsRecording(false);
      if (discardRecordingRef.current) { discardRecordingRef.current = false; recordingChunksRef.current = []; return; }
      setUploading(true);
      try {
        const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
        const path = `${currentUser.id}/${chatId}/${crypto.randomUUID()}.${ext}`;
        const supabase = createBrowserSupabase();
        
        // Ensure bucket 'chat-voice-notes' exists and is PUBLIC
        await supabase.storage.from('chat-voice-notes').upload(path, blob, { contentType: blob.type });
        const { data } = supabase.storage.from('chat-voice-notes').getPublicUrl(path);
        
        await supabase.from('messages').insert({ conversation_id: chatId, sender_id: currentUser.id, content: data.publicUrl, message_type: 'audio' });
      } catch (err) { alert('Upload failed. Ensure the Supabase bucket is Public.'); } finally { setUploading(false); }
    };
    recorder.stop();
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
  }

  function cancelVoiceRecording() { 
    const recorder = mediaRecorderRef.current; 
    if (!recorder || recorder.state === 'inactive') return; 
    discardRecordingRef.current = true; 
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current); 
    recorder.stop(); 
    setRecordingSeconds(0); 
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    setUploading(true);
    const formData = new FormData(); formData.append('file', file); formData.append('upload_preset', 'primemart_preset');
    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
      const data = await res.json();
      if (data.secure_url) {
        const supabase = createBrowserSupabase();
        await supabase.from('messages').insert({ conversation_id: chatId, sender_id: currentUser.id, content: data.secure_url, message_type: 'image' });
      }
    } finally { setUploading(false); }
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const otherProfile = Array.isArray(otherUser?.seller_profiles) ? otherUser.seller_profiles[0] : otherUser?.seller_profiles;
  const displayName = otherProfile?.business_name || otherUser?.name || 'User';
  const displayAvatar = otherProfile?.logo_url || null;
  
  let lastDate = '';

  return (
    <div className="relative flex h-[100dvh] min-h-0 flex-col overflow-hidden overscroll-none bg-[#f4f7fb] dark:bg-[#07111f]">
      
      {viewingImage && (
        <div className="fixed inset-0 z-[300] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in" onClick={() => setViewingImage(null)}>
          <button className="absolute top-6 right-6 p-2 bg-white/10 rounded-full text-white"><X className="h-6 w-6" /></button>
          <img src={viewingImage} alt="Full screen" className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" onClick={e => e.stopPropagation()} />
        </div>
      )}

      <header className="z-50 flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-3 py-3 shadow-[0_8px_30px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0a1728]/90 sm:px-5">
        <div className="flex items-center gap-2">
          <button onClick={() => router.push('/messages')} className="rounded-2xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"><ArrowLeft className="h-5 w-5" /></button>
          <Link href={`/store/${otherUser?.store_slug || otherUser?.seller_code || otherUser?.id}`} className="flex items-center gap-3 hover:opacity-80">
             <div className="relative h-11 w-11 overflow-hidden rounded-2xl border-2 border-white shadow-lg shadow-emerald-500/10 dark:border-white/10">
               <ChatAvatar src={displayAvatar} name={displayName} />
             </div>
             <div>
               <h1 className="max-w-[150px] truncate text-[15px] font-black tracking-tight text-slate-900 dark:text-white">{displayName}</h1>
               <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
                 {isOtherTyping ? <span className="animate-pulse">typing...</span> : isOtherOnline ? <><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Online</> : 'Offline'}
               </p>
             </div>
          </Link>
        </div>
        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
          <button onClick={() => startCall('video')} className="rounded-2xl border border-slate-200 bg-white p-2.5 text-indigo-600 shadow-sm transition hover:-translate-y-0.5 dark:border-white/10 dark:bg-white/5 dark:text-indigo-300"><Video className="h-5 w-5" /></button>
          <button onClick={() => startCall('audio')} className="rounded-2xl border border-slate-200 bg-white p-2.5 text-emerald-600 shadow-sm transition hover:-translate-y-0.5 dark:border-white/10 dark:bg-white/5 dark:text-emerald-300"><Phone className="h-5 w-5" /></button>
          <button onClick={() => setShowOptionsMenu(!showOptionsMenu)} className="rounded-2xl p-2.5 transition hover:bg-slate-100 dark:hover:bg-white/10"><MoreVertical className="h-5 w-5" /></button>
        </div>
      </header>

      <div ref={scrollContainerRef} onScroll={handleScroll} className="relative min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.08),transparent_32%)] p-4 sm:p-6">
        {messages.map((msg, index) => {
          const isMe = msg.sender_id === currentUser.id;
          const msgDate = new Date(msg.created_at).toLocaleDateString();
          const showDate = msgDate !== lastDate;
          lastDate = msgDate;
          
          const prevMsg = messages[index - 1];
          const isConsecutive = prevMsg && prevMsg.sender_id === msg.sender_id && (new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime()) < 120000;
          
          const repliedMsg = msg.reply_to_id ? messages.find(m => m.id === msg.reply_to_id) : null;
          const isSystem = msg.message_type === 'system';

          if (isSystem) return <div key={msg.id} className="flex justify-center my-4"><span className="text-[10px] font-bold text-muted-foreground bg-background/80 px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1"><PhoneCall className="h-3 w-3" /> {msg.content}</span></div>;

          return (
            <div key={msg.id} className="relative">
              {showDate && <div className="flex justify-center my-6"><span className="text-[10px] font-bold text-muted-foreground bg-background/80 px-3 py-1 rounded-full shadow-sm uppercase tracking-wider">{formatDate(msg.created_at)}</span></div>}
              
              <div className={cn("flex w-full", isMe ? "justify-end" : "justify-start", isConsecutive ? "mb-1" : "mb-3 mt-3")}>
                <div className={cn("group relative max-w-[88%] px-3.5 py-2.5 text-[14px] leading-relaxed shadow-[0_4px_12px_rgba(15,23,42,0.05)] ring-1 ring-black/[0.03]", isMe ? "rounded-2xl rounded-tr-sm bg-gradient-to-br from-emerald-500 to-teal-600 text-white" : "rounded-2xl rounded-tl-sm bg-white text-slate-800 dark:bg-[#142235] dark:text-slate-100", msg.isOptimistic && "opacity-70")}>
                  {repliedMsg && <div className="mb-1.5 bg-black/5 dark:bg-white/5 border-l-4 border-primary p-1.5 rounded text-xs"><p className="font-bold text-primary text-[10px]">{repliedMsg.sender_id === currentUser.id ? 'You' : displayName}</p><p className="truncate opacity-70">{repliedMsg.content}</p></div>}
                  
                  {msg.message_type === 'audio' ? (
                    <VoiceNotePlayer src={msg.content} isMe={isMe} />
                  ) : msg.message_type === 'image' || (msg.content && msg.content.match(/\.(jpeg|jpg|gif|png)$/i)) ? (
                    <div className="relative mt-1 h-56 w-56 overflow-hidden rounded-xl bg-secondary cursor-pointer" onClick={() => setViewingImage(msg.content)}>
                      <Image src={msg.content} alt="Attachment" fill className="object-cover" />
                    </div>
                  ) : (
                    <span className="break-words">{msg.content}</span>
                  )}

                  <div className={cn("float-right ml-3 mt-1 flex items-center justify-end gap-1", isMe ? "text-white/70" : "text-slate-400")}>
                    <span className="text-[9px]">{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {isMe && (msg.isOptimistic ? <Clock className="h-3 w-3" /> : msg.is_read ? <CheckCheck className="h-3 w-3 text-blue-500" /> : <Check className="h-3 w-3" />)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {isOtherTyping && (
          <div className="flex justify-start mb-3 mt-3 animate-in fade-in slide-in-from-bottom-2">
            <div className="bg-white dark:bg-[#142235] rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm ring-1 ring-black/[0.03] flex items-center gap-1">
              <span className="h-1.5 w-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 bg-slate-400 rounded-full animate-bounce" />
            </div>
          </div>
        )}
        
        <div ref={bottomRef} className="h-4" />
      </div>

      <div className="shrink-0 border-t border-slate-200/80 bg-white/90 p-3 pb-safe shadow-[0_-8px_30px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0a1728]/90 sm:px-5">
        <form onSubmit={handleSend} className="mx-auto flex max-w-4xl items-end gap-2">
          <div className="flex min-h-[48px] flex-1 items-end rounded-2xl border border-slate-200 bg-slate-50 px-2 py-1.5 shadow-inner dark:border-white/10 dark:bg-white/[0.06]">
            <button type="button" onClick={() => setShowEmoji(!showEmoji)} className="p-1.5 text-muted-foreground hover:text-foreground"><Smile className="h-5 w-5" /></button>
            <textarea value={newMessage} onChange={(e) => { setNewMessage(e.target.value); handleTyping(); }} placeholder="Message" rows={1} className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none resize-none max-h-32 [scrollbar-width:none]" onInput={(e) => { const target = e.target as HTMLTextAreaElement; target.style.height = 'auto'; target.style.height = `${Math.min(target.scrollHeight, 128)}px`; }} />
            <label className="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer">{uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}<input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} /></label>
          </div>
          {newMessage.trim() ? (
            <button type="submit" className="h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md active:scale-90 transition-transform"><Send className="h-5 w-5 ml-0.5" /></button>
          ) : isRecording ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={cancelVoiceRecording} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-red-200 bg-white text-red-500 shadow-md transition active:scale-90 dark:border-red-400/20 dark:bg-white/10"><X className="h-5 w-5" /></button>
              <button type="button" onClick={stopVoiceRecording} disabled={uploading} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-500 text-white shadow-lg shadow-red-500/20 transition active:scale-90 disabled:opacity-50"><StopCircle className="h-5 w-5" /></button>
            </div>
          ) : (
            <button type="button" onClick={startVoiceRecording} disabled={uploading} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20 transition active:scale-90 disabled:opacity-50"><Mic className="h-5 w-5" /></button>
          )}
        </form>
      </div>
    </div>
  );
}