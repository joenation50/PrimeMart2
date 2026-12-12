'use client';

import { useEffect, useState, useRef } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useParams, useRouter } from 'next/navigation';
import { 
  Loader2, ArrowLeft, Send, Package, Check, CheckCheck, Image as ImageIcon, 
  Mic, Smile, X, ChevronDown, Phone, Video, MoreVertical, CornerDownRight,
  ShieldAlert, Trash2, UserCircle, PhoneCall
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { useCall } from '@/components/call-provider';

const EMOJIS = ['❤️', '😂', '😮', '😢', '👍', '🔥', '💯', '🙏', '🎉', '😍', '😡', '👏'];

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
      name,
      avatar: profile?.logo_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`,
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
  const displayAvatar = otherProfile?.logo_url || 'https://ui-avatars.com/api/?name=' + displayName;
  
  let lastDate = '';

  return (
    <div className="flex flex-col h-screen bg-[#efeae2] dark:bg-[#0b141a] overflow-hidden relative">
      <header className="shrink-0 z-50 flex items-center justify-between px-3 py-2 bg-background border-b border-border shadow-sm">
        <div className="flex items-center gap-2">
          <button onClick={() => router.push('/messages')} className="p-2 rounded-full hover:bg-secondary"><ArrowLeft className="h-5 w-5" /></button>
          <Link href={`/store/${otherUser?.store_slug || otherUser?.seller_code || otherUser?.id}`} className="flex items-center gap-3 hover:opacity-80">
             <div className="relative h-10 w-10 rounded-full overflow-hidden border border-border">
               <Image src={displayAvatar} alt="User" fill className="object-cover" />
             </div>
             <div><h1 className="text-[15px] font-bold truncate max-w-[120px]">{displayName}</h1><p className="text-[11px] text-muted-foreground">Online</p></div>
          </Link>
        </div>
        <div className="flex items-center gap-1 text-muted-foreground">
          <button onClick={() => startCall('video')} className="p-2 rounded-full hover:bg-secondary text-primary"><Video className="h-5 w-5" /></button>
          <button onClick={() => startCall('audio')} className="p-2 rounded-full hover:bg-secondary text-primary"><Phone className="h-5 w-5" /></button>
          <button onClick={() => setShowOptionsMenu(!showOptionsMenu)} className="p-2 rounded-full hover:bg-secondary"><MoreVertical className="h-5 w-5" /></button>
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
        <div className="shrink-0 bg-background border-b border-border px-4 py-2 flex items-center justify-between z-40">
          <div className="flex items-center gap-2"><Package className="h-4 w-4 text-primary" /><span className="text-xs font-bold truncate max-w-[200px]">{chatDetails.listing.title}</span></div>
          <Link href={`/listing/${chatDetails.listing.id}`} className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-full">View Item</Link>
        </div>
      )}

      <div ref={scrollContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto p-4 space-y-2 relative bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-opacity-10">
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
                <div onDoubleClick={() => toggleReaction(msg.id, '❤️')} className={cn("relative max-w-[85%] rounded-xl px-2.5 py-1.5 shadow-sm text-[14px] leading-relaxed group", isMe ? "bg-[#d9fdd3] dark:bg-[#005c4b] text-black dark:text-white rounded-tr-none" : "bg-white dark:bg-[#202c33] text-black dark:text-white rounded-tl-none")}>
                  {repliedMsg && <div className="mb-1.5 bg-black/5 dark:bg-white/5 border-l-4 border-primary p-1.5 rounded text-xs"><p className="font-bold text-primary text-[10px]">{repliedMsg.sender_id === currentUser.id ? 'You' : displayName}</p><p className="truncate opacity-70">{repliedMsg.content}</p></div>}
                  {msg.message_type === 'image' || msg.content.startsWith('http') ? <div className="relative w-56 h-56 rounded-lg overflow-hidden mt-1 bg-secondary"><Image src={msg.content} alt="Attachment" fill className="object-cover" /></div> : <span className="break-words">{msg.content}</span>}
                  <div className={cn("flex items-center justify-end gap-1 mt-1 float-right ml-3", isMe ? "text-black/50 dark:text-white/60" : "text-muted-foreground")}>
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

      <div className="shrink-0 bg-background border-t border-border p-2 pb-safe">
        {replyTo && <div className="flex items-center justify-between bg-secondary/50 p-2 rounded-lg mb-2 border-l-4 border-primary"><div className="min-w-0"><p className="text-[10px] font-bold text-primary">Replying to {replyTo.sender_id === currentUser.id ? 'Yourself' : displayName}</p><p className="text-xs truncate text-muted-foreground">{replyTo.content}</p></div><button onClick={() => setReplyTo(null)} className="p-1 bg-background rounded-full"><X className="h-3 w-3" /></button></div>}
        <form onSubmit={handleSend} className="flex items-end gap-2">
          <div className="flex-1 bg-secondary rounded-2xl flex items-end px-2 py-1.5 min-h-[44px]">
            <button type="button" onClick={() => setShowEmoji(!showEmoji)} className="p-1.5 text-muted-foreground hover:text-foreground"><Smile className="h-5 w-5" /></button>
            <textarea value={newMessage} onChange={(e) => setNewMessage(e.target.value)} placeholder="Message" rows={1} className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none resize-none max-h-24 [scrollbar-width:none]" />
            <label className="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer">{uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}<input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} /></label>
          </div>
          {newMessage.trim() ? (
            <button type="submit" className="h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md active:scale-90 transition-transform"><Send className="h-5 w-5 ml-0.5" /></button>
          ) : (
            <button type="button" className="h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md active:scale-90 transition-transform"><Mic className="h-5 w-5" /></button>
          )}
        </form>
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
