'use client';

import { useEffect, useState, useRef } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useParams, useRouter } from 'next/navigation';
import { 
  Loader2, ArrowLeft, Send, Package, Check, CheckCheck, Image as ImageIcon, 
  Mic, StopCircle, Smile, X, ChevronDown, Phone, Video, MoreVertical, CornerDownRight,
  ShieldAlert, Trash2, UserCircle, PhoneCall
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

// Native browser WebRTC uses Supabase Realtime for signaling.
// STUN helps peers discover a direct route without adding a calling provider.
const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardRecordingRef = useRef(false);
  
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);

  // Calls live in the root provider so they survive route navigation.
  const { callState, attachConversation, startCall } = useCall();

  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const chatChannelRef = useRef<any>(null);

  // 1. INIT CHAT & SIGNALING
  useEffect(() => {
    async function initChat() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setCurrentUser(user);

      const { data: chat } = await supabase.from('conversations').select(`*, buyer:buyer_id(id, name, role, store_slug, seller_code, seller_profiles(business_name, logo_url)), seller:seller_id(id, name, role, store_slug, seller_code, seller_profiles(business_name, logo_url)), listing:listing_id(id, title, price, images)`).eq('id', chatId).single();
      
      if (!chat) { router.replace('/messages'); return; }
      setChatDetails(chat);
      setOtherUser(chat.buyer_id === user.id ? chat.seller : chat.buyer);

      const { data: msgs } = await supabase.from('messages').select('*').eq('conversation_id', chatId).order('created_at', { ascending: true });
      setMessages((msgs || []) as any[]);
      setLoading(false);

      await supabase.from('messages').update({ is_read: true }).eq('conversation_id', chatId).neq('sender_id', user.id);

      // Setup Chat Realtime
      chatChannelRef.current = supabase.channel(`room_${chatId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${chatId}` }, (payload) => {
          setMessages(prev => [...prev, payload.new]);
          if (payload.new.sender_id !== user.id) supabase.from('messages').update({ is_read: true }).eq('id', payload.new.id);
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${chatId}` }, (payload) => {
          setMessages(prev => prev.map(message => message.id === payload.new.id ? { ...message, ...payload.new } : message));
        })
        .subscribe();

      // Call signaling is owned by the persistent CallProvider.
    }
    initChat();

    return () => {
      const supabase = createBrowserSupabase();
      if (chatChannelRef.current) supabase.removeChannel(chatChannelRef.current);
      // The persistent CallProvider owns call cleanup and stays mounted across navigation.
    };
  }, [chatId, router]);

  useEffect(() => {
    if (!otherUser) return;
    const profile = Array.isArray(otherUser.seller_profiles) ? otherUser.seller_profiles[0] : otherUser.seller_profiles;
    const name = profile?.business_name || otherUser.name || 'User';
    attachConversation({
      chatId,
      peerId: otherUser.id,
      name,
      avatar: profile?.logo_url || null,
    });
  }, [attachConversation, chatId, otherUser]);

  useEffect(() => { 
    if (!showScrollBottom && callState === 'idle') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); 
    }
  }, [messages, showScrollBottom, callState]);

  function handleScroll() {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    setShowScrollBottom(scrollHeight - scrollTop - clientHeight > 200);
  }

  function chooseAudioMimeType() {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    return candidates.find(type => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) || '';
  }

  async function startVoiceRecording() {
    if (isRecording || uploading) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const mimeType = chooseAudioMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 64000 } : undefined);
      recordingChunksRef.current = [];
      discardRecordingRef.current = false;
      recordingStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size > 0) recordingChunksRef.current.push(event.data); };
      recorder.start(250);
      setRecordingSeconds(0);
      setIsRecording(true);
      recordingTimerRef.current = setInterval(() => setRecordingSeconds(value => value + 1), 1000);
    } catch {
      alert('Please allow microphone access to record a voice note.');
    }
  }

  function stopVoiceRecording() {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    recorder.onstop = async () => {
      const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      recordingStreamRef.current?.getTracks().forEach(track => track.stop());
      recordingStreamRef.current = null;
      mediaRecorderRef.current = null;
      setIsRecording(false);
      if (discardRecordingRef.current) {
        discardRecordingRef.current = false;
        recordingChunksRef.current = [];
        return;
      }
      setUploading(true);
      try {
        const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
        const path = `${currentUser.id}/${chatId}/${crypto.randomUUID()}.${extension}`;
        const supabase = createBrowserSupabase();
        const { error: uploadError } = await supabase.storage.from('chat-voice-notes').upload(path, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from('chat-voice-notes').getPublicUrl(path);
        await supabase.from('messages').insert({ conversation_id: chatId, sender_id: currentUser.id, content: data.publicUrl, message_type: 'audio' });
      } catch (error) {
        console.error('Voice note upload failed', error);
        alert('Voice note could not be uploaded. Please try again.');
      } finally { setUploading(false); }
    };
    recorder.stop();
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    recordingTimerRef.current = null;
  }

  function cancelVoiceRecording() {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    discardRecordingRef.current = true;
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    recordingTimerRef.current = null;
    recorder.stop();
    setRecordingSeconds(0);
  }

  useEffect(() => () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    recordingStreamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

  // --- CHAT LOGIC ---
  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!newMessage.trim()) return;
    const supabase = createBrowserSupabase();
    const text = newMessage.trim();
    setNewMessage(''); setReplyTo(null); setShowEmoji(false);
    await supabase.from('messages').insert({ conversation_id: chatId, sender_id: currentUser.id, content: text, reply_to_id: replyTo?.id || null });
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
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

  async function toggleReaction(msgId: string, emoji: string) {
    const supabase = createBrowserSupabase();
    const msg = messages.find(m => m.id === msgId);
    const currentReactions = msg.reactions || {};
    const users = currentReactions[emoji] || [];
    
    let newUsers = users.includes(currentUser.id) ? users.filter((id: string) => id !== currentUser.id) : [...users, currentUser.id];
    const newReactions = { ...currentReactions, [emoji]: newUsers };
    if (newUsers.length === 0) delete newReactions[emoji];

    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, reactions: newReactions } : m));
    await supabase.from('messages').update({ reactions: newReactions }).eq('id', msgId);
    setActiveReactionMsgId(null);
  }

  async function handleClearChat() {
    if (!confirm("Are you sure you want to clear all messages in this chat? This cannot be undone.")) return;
    setShowOptionsMenu(false);
    const supabase = createBrowserSupabase();
    await supabase.from('messages').delete().eq('conversation_id', chatId);
    setMessages([]);
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const otherProfile = Array.isArray(otherUser?.seller_profiles) ? otherUser.seller_profiles[0] : otherUser?.seller_profiles;
  const displayName = otherProfile?.business_name || otherUser?.name || 'User';
  const displayAvatar = otherProfile?.logo_url || null;
  
  let lastDate = '';

  return (
    <div className="relative flex h-[100dvh] min-h-0 flex-col overflow-hidden overscroll-none bg-[#f4f7fb] dark:bg-[#07111f]">
      <header className="z-50 flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-3 py-3 shadow-[0_8px_30px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0a1728]/90 sm:px-5">
        <div className="flex items-center gap-2">
          <button onClick={() => router.push('/messages')} className="rounded-2xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"><ArrowLeft className="h-5 w-5" /></button>
          <Link href={`/store/${otherUser?.store_slug || otherUser?.seller_code || otherUser?.id}`} className="flex items-center gap-3 hover:opacity-80">
             <div className="relative h-11 w-11 overflow-hidden rounded-2xl border-2 border-white shadow-lg shadow-emerald-500/10 dark:border-white/10">
               <ChatAvatar src={displayAvatar} name={displayName} />
             </div>
             <div><h1 className="max-w-[150px] truncate text-[15px] font-black tracking-tight text-slate-900 dark:text-white">{displayName}</h1><p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Available to chat</p></div>
          </Link>
        </div>
        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
          <button onClick={() => startCall('video')} className="rounded-2xl border border-slate-200 bg-white p-2.5 text-indigo-600 shadow-sm transition hover:-translate-y-0.5 dark:border-white/10 dark:bg-white/5 dark:text-indigo-300" aria-label="Start video call"><Video className="h-5 w-5" /></button>
          <button onClick={() => startCall('audio')} className="rounded-2xl border border-slate-200 bg-white p-2.5 text-emerald-600 shadow-sm transition hover:-translate-y-0.5 dark:border-white/10 dark:bg-white/5 dark:text-emerald-300" aria-label="Start voice call"><Phone className="h-5 w-5" /></button>
          <button onClick={() => setShowOptionsMenu(!showOptionsMenu)} className="rounded-2xl p-2.5 transition hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Chat options"><MoreVertical className="h-5 w-5" /></button>
        </div>
      </header>

      {/* OPTIONS MENU */}
      {showOptionsMenu && (
        <div className="absolute top-16 right-2 z-[60] bg-card border border-border shadow-xl rounded-2xl w-56 py-2 animate-in zoom-in-95 origin-top-right">
          <button onClick={() => { setShowOptionsMenu(false); router.push(`/store/${otherUser?.id}`); }} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary text-sm font-medium"><UserCircle className="h-4 w-4" /> View Profile</button>
          <button onClick={handleClearChat} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-red-500/10 text-red-500 text-sm font-medium"><Trash2 className="h-4 w-4" /> Clear Chat</button>
          <button onClick={() => setShowOptionsMenu(false)} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-red-500/10 text-red-500 text-sm font-medium"><ShieldAlert className="h-4 w-4" /> Block & Report</button>
        </div>
      )}

      {chatDetails?.listing && (
        <div className="z-40 flex shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/70 px-5 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center gap-2"><Package className="h-4 w-4 text-primary" /><span className="text-xs font-bold truncate max-w-[200px]">{chatDetails.listing.title}</span></div>
          <Link href={`/listing/${chatDetails.listing.id}`} className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-full">View Item</Link>
        </div>
      )}

      <div ref={scrollContainerRef} onScroll={handleScroll} className="relative min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.08),transparent_32%)] p-4 sm:p-6">
        {messages.map((msg) => {
          const isMe = msg.sender_id === currentUser.id;
          const msgDate = new Date(msg.created_at).toLocaleDateString();
          const showDate = msgDate !== lastDate;
          lastDate = msgDate;
          const repliedMsg = msg.reply_to_id ? messages.find(m => m.id === msg.reply_to_id) : null;
          const isSystem = msg.message_type === 'system';

          if (isSystem) {
            return (
              <div key={msg.id} className="flex justify-center my-2">
                <span className="text-[10px] font-bold text-muted-foreground bg-background/80 px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1"><PhoneCall className="h-3 w-3" /> {msg.content}</span>
              </div>
            );
          }

          return (
            <div key={msg.id} className="relative">
              {showDate && <div className="flex justify-center my-4"><span className="text-[10px] font-bold text-muted-foreground bg-background/80 px-3 py-1 rounded-full shadow-sm uppercase tracking-wider">{formatDate(msg.created_at)}</span></div>}
              <div className={cn("flex w-full mb-1", isMe ? "justify-end" : "justify-start")}>
                <div onDoubleClick={() => toggleReaction(msg.id, '❤️')} className={cn("group relative max-w-[88%] rounded-[1.35rem] px-3.5 py-2.5 text-[14px] leading-relaxed shadow-[0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-black/[0.03]", isMe ? "rounded-tr-md bg-gradient-to-br from-emerald-500 to-teal-600 text-white" : "rounded-tl-md bg-white text-slate-800 dark:bg-[#142235] dark:text-slate-100")}>
                  {repliedMsg && <div className="mb-1.5 bg-black/5 dark:bg-white/5 border-l-4 border-primary p-1.5 rounded text-xs"><p className="font-bold text-primary text-[10px]">{repliedMsg.sender_id === currentUser.id ? 'You' : displayName}</p><p className="truncate opacity-70">{repliedMsg.content}</p></div>}
                  {msg.message_type === 'audio' ? <div className="mt-1 flex min-w-[240px] items-center gap-2 rounded-2xl bg-black/10 p-2"><Mic className="h-4 w-4 shrink-0" /><audio controls preload="metadata" src={msg.content} className="h-9 w-full max-w-[260px]" /></div> : msg.message_type === 'image' || msg.content.startsWith('http') ? <div className="relative mt-1 h-56 w-56 overflow-hidden rounded-2xl bg-secondary"><Image src={msg.content} alt="Attachment" fill className="object-cover" /></div> : <span className="break-words">{msg.content}</span>}
                  <div className={cn("float-right ml-3 mt-1 flex items-center justify-end gap-1", isMe ? "text-white/70" : "text-slate-400")}>
                    <span className="text-[9px]">{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {isMe && (msg.is_read ? <CheckCheck className="h-3 w-3 text-blue-500" /> : <Check className="h-3 w-3" />)}
                  </div>
                  {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                    <div className={cn("absolute -bottom-3 flex gap-1 bg-background shadow-md border border-border rounded-full px-1.5 py-0.5 z-10", isMe ? "right-2" : "left-2")}>
                      {Object.entries(msg.reactions).map(([emoji, users]: any) => users.length > 0 && (
                        <span key={emoji} className="text-[10px] flex items-center">{emoji} <span className="text-[8px] ml-0.5 text-muted-foreground">{users.length > 1 ? users.length : ''}</span></span>
                      ))}
                    </div>
                  )}
                  <button onClick={() => setReplyTo(msg)} className={cn("absolute top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-1 bg-background border border-border rounded-full shadow-sm", isMe ? "-left-8" : "-right-8")}><CornerDownRight className="h-3.5 w-3.5 text-muted-foreground" /></button>
                  <button onClick={() => setActiveReactionMsgId(msg.id)} className={cn("absolute top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-1 bg-background border border-border rounded-full shadow-sm", isMe ? "-left-14" : "-right-14")}><Smile className="h-3.5 w-3.5 text-muted-foreground" /></button>
                </div>
              </div>
              {activeReactionMsgId === msg.id && (
                <div className={cn("absolute z-50 top-0 bg-background border border-border shadow-xl rounded-full flex gap-1 p-1 animate-in zoom-in-95", isMe ? "right-10" : "left-10")}>
                  {EMOJIS.map(e => <button key={e} onClick={() => toggleReaction(msg.id, e)} className="p-1.5 hover:bg-secondary rounded-full text-lg transition-transform hover:scale-125">{e}</button>)}
                  <button onClick={() => setActiveReactionMsgId(null)} className="p-1.5 hover:bg-red-500/10 text-red-500 rounded-full"><X className="h-4 w-4" /></button>
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} className="h-4" />
      </div>

      {showScrollBottom && <button onClick={() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); setShowScrollBottom(false); }} className="absolute bottom-24 right-4 h-10 w-10 bg-background border border-border rounded-full shadow-lg flex items-center justify-center z-40 animate-in fade-in"><ChevronDown className="h-5 w-5 text-muted-foreground" /></button>}

      <div className="shrink-0 border-t border-slate-200/80 bg-white/90 p-3 pb-safe shadow-[0_-8px_30px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0a1728]/90 sm:px-5">
        {replyTo && <div className="flex items-center justify-between bg-secondary/50 p-2 rounded-lg mb-2 border-l-4 border-primary"><div className="min-w-0"><p className="text-[10px] font-bold text-primary">Replying to {replyTo.sender_id === currentUser.id ? 'Yourself' : displayName}</p><p className="text-xs truncate text-muted-foreground">{replyTo.content}</p></div><button onClick={() => setReplyTo(null)} className="p-1 bg-background rounded-full"><X className="h-3 w-3" /></button></div>}
        <form onSubmit={handleSend} className="mx-auto flex max-w-4xl items-end gap-2">
          <div className="flex min-h-[48px] flex-1 items-end rounded-2xl border border-slate-200 bg-slate-50 px-2 py-1.5 shadow-inner dark:border-white/10 dark:bg-white/[0.06]">
            <button type="button" onClick={() => setShowEmoji(!showEmoji)} className="p-1.5 text-muted-foreground hover:text-foreground"><Smile className="h-5 w-5" /></button>
            <textarea value={newMessage} onChange={(e) => setNewMessage(e.target.value)} placeholder="Message" rows={1} className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none resize-none max-h-24 [scrollbar-width:none]" />
            <label className="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer">{uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}<input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} /></label>
          </div>
          {newMessage.trim() ? (
            <button type="submit" className="h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md active:scale-90 transition-transform"><Send className="h-5 w-5 ml-0.5" /></button>
          ) : isRecording ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={cancelVoiceRecording} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-red-200 bg-white text-red-500 shadow-md transition active:scale-90 dark:border-red-400/20 dark:bg-white/10" aria-label="Cancel voice note"><X className="h-5 w-5" /></button>
              <button type="button" onClick={stopVoiceRecording} disabled={uploading} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-500 text-white shadow-lg shadow-red-500/20 transition active:scale-90 disabled:opacity-50" aria-label="Send voice note"><StopCircle className="h-5 w-5" /></button>
            </div>
          ) : (
            <button type="button" onClick={startVoiceRecording} disabled={uploading} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20 transition active:scale-90 disabled:opacity-50" aria-label="Record voice note"><Mic className="h-5 w-5" /></button>
          )}
        </form>
        {isRecording && <div className="mx-auto mt-2 flex max-w-4xl items-center gap-2 px-2 text-xs font-bold text-red-500"><span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Recording {Math.floor(recordingSeconds / 60).toString().padStart(2, '0')}:{(recordingSeconds % 60).toString().padStart(2, '0')} · Tap stop to send</div>}
        {showEmoji && (
          <div className="absolute bottom-16 left-2 bg-background border border-border shadow-xl rounded-2xl p-2 w-64 grid grid-cols-6 gap-1 z-50 animate-in slide-in-from-bottom-2">
            {EMOJIS.map(e => <button key={e} type="button" onClick={() => setNewMessage(prev => prev + e)} className="text-2xl hover:bg-secondary rounded p-1">{e}</button>)}
          </div>
        )}
      </div>

      {/* The persistent CallProvider renders the call dock above every route. */}
    </div>
  );
}
