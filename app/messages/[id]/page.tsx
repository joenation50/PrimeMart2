'use client';

import { useEffect, useState, useRef } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, Send, Package, Check, CheckCheck, Image as ImageIcon } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const QUICK_REPLIES = [
  "Yes, it's still available!",
  "What is your location?",
  "Sorry, the price is fixed.",
  "I can deliver to you.",
  "Check out my store for more items!"
];

export default function ChatRoomPage() {
  const params = useParams();
  const router = useRouter();
  const chatId = params.id as string;

  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [chatDetails, setChatDetails] = useState<any>(null);
  
  const [isOtherUserOnline, setIsOtherUserOnline] = useState(false);
  const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);
  
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    async function initChat() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setCurrentUser(user);

      const { data: chat } = await supabase
        .from('conversations')
        .select(`
          *,
          buyer:buyer_id(id, name, seller_profiles(business_name, logo_url)),
          seller:seller_id(id, name, seller_profiles(business_name, logo_url)),
          listing:listing_id(id, title, price)
        `)
        .eq('id', chatId)
        .single();
      
      if (!chat) { router.replace('/messages'); return; }
      setChatDetails(chat);

      const { data: msgs } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', chatId)
        .order('created_at', { ascending: true });
      
      setMessages(msgs || []);
      setLoading(false);

      await supabase.from('messages').update({ is_read: true }).eq('conversation_id', chatId).neq('sender_id', user.id);

      const channel = supabase.channel(`room_${chatId}`, {
        config: { presence: { key: user.id } }
      });

      channel
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${chatId}` }, (payload) => {
          setMessages((prev) => [...prev, payload.new]);
          if (payload.new.sender_id !== user.id) {
             supabase.from('messages').update({ is_read: true }).eq('id', payload.new.id);
          }
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${chatId}` }, (payload) => {
          setMessages((prev) => prev.map(m => m.id === payload.new.id ? payload.new : m));
        })
        .on('broadcast', { event: 'typing' }, (payload) => {
          if (payload.payload.user_id !== user.id) {
            setIsOtherUserTyping(payload.payload.is_typing);
          }
        })
        .on('presence', { event: 'sync' }, () => {
          const state = channel.presenceState();
          const otherId = chat.buyer_id === user.id ? chat.seller_id : chat.buyer_id;
          setIsOtherUserOnline(!!state[otherId]);
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.track({ online_at: new Date().toISOString() });
          }
        });

      channelRef.current = channel;

      return () => {
        supabase.removeChannel(channel);
      };
    }
    initChat();
  }, [chatId, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOtherUserTyping]);

  function handleTyping() {
    if (!channelRef.current) return;
    
    channelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { user_id: currentUser.id, is_typing: true }
    });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      channelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: { user_id: currentUser.id, is_typing: false }
      });
    }, 2000);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;

    setSending(true);
    const supabase = createBrowserSupabase();
    const text = newMessage.trim();
    setNewMessage(''); 

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { user_id: currentUser.id, is_typing: false } });

    await supabase.from('messages').insert({
      conversation_id: chatId,
      sender_id: currentUser.id,
      content: text,
    });

    setSending(false);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'primemart_preset');

    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      
      if (data.secure_url) {
        const supabase = createBrowserSupabase();
        await supabase.from('messages').insert({
          conversation_id: chatId,
          sender_id: currentUser.id,
          content: data.secure_url,
        });
      }
    } catch (err) {
      alert("Image upload failed. Check your connection.");
    } finally {
      setUploading(false);
    }
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const isBuyer = chatDetails?.buyer_id === currentUser?.id;
  const otherPerson = isBuyer ? chatDetails?.seller : chatDetails?.buyer;
  const otherProfile = Array.isArray(otherPerson?.seller_profiles) ? otherPerson.seller_profiles[0] : otherPerson?.seller_profiles;
  const displayName = otherProfile?.business_name || otherPerson?.name || 'User';

  return (
    <div className="flex flex-col h-screen bg-background">
      
      <header className="shrink-0 z-50 flex items-center justify-between bg-background/90 px-4 py-3 backdrop-blur-md border-b border-border/50 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/messages')} className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </button>
          <div className="flex items-center gap-3">
             <div className="relative h-10 w-10 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                {otherProfile?.logo_url ? (
                  <Image src={otherProfile.logo_url} alt={displayName} fill className="object-cover" />
                ) : (
                  <span className="font-bold text-sm text-muted-foreground">{displayName.charAt(0)}</span>
                )}
                {isOtherUserOnline && (
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-background"></span>
                )}
             </div>
             <div>
               <h1 className="text-sm font-bold text-foreground">{displayName}</h1>
               <p className="text-[10px] text-muted-foreground">
                 {isOtherUserOnline ? <span className="text-green-500 font-medium">Online</span> : 'Offline'}
               </p>
             </div>
          </div>
        </div>
      </header>

      {chatDetails?.listing && (
        <div className="shrink-0 bg-secondary/50 border-b border-border px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            <span className="text-xs font-semibold text-foreground truncate max-w-[200px]">{chatDetails.listing.title}</span>
          </div>
          <Link href={`/listing/${chatDetails.listing.id}`} className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-full">
            View Item
          </Link>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => {
          const isMe = msg.sender_id === currentUser.id;
          return (
            <div key={msg.id} className={cn("flex w-full", isMe ? "justify-end" : "justify-start")}>
              <div 
                className={cn(
                  "max-w-[75%] px-4 py-2.5 rounded-2xl text-sm shadow-sm relative group",
                  isMe 
                    ? "bg-primary text-primary-foreground rounded-br-sm" 
                    : "bg-card text-foreground rounded-bl-sm border border-border"
                )}
              >
                {/* RENDER IMAGE OR TEXT */}
                {msg.content.startsWith('http') ? (
                  <div className="relative w-48 h-48 sm:w-64 sm:h-64 rounded-xl overflow-hidden mt-1 bg-secondary border border-border">
                    <Image src={msg.content} alt="Attachment" fill className="object-cover" />
                  </div>
                ) : (
                  <span>{msg.content}</span>
                )}

                {isMe && (
                  <div className="absolute -bottom-4 right-1 flex items-center">
                    {msg.is_read ? (
                      <CheckCheck className="h-3 w-3 text-blue-500" />
                    ) : (
                      <Check className="h-3 w-3 text-muted-foreground" />
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isOtherUserTyping && (
          <div className="flex w-full justify-start">
            <div className="bg-card border border-border px-4 py-3 rounded-2xl rounded-bl-sm flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.3s]"></span>
              <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.15s]"></span>
              <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"></span>
            </div>
          </div>
        )}
        
        <div ref={bottomRef} className="h-4" />
      </div>

      {/* QUICK REPLIES FOR SELLERS */}
      {!isBuyer && (
        <div className="shrink-0 flex gap-2 overflow-x-auto px-4 pb-2 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {QUICK_REPLIES.map((reply, i) => (
            <button 
              key={i} 
              onClick={() => setNewMessage(reply)}
              className="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
            >
              {reply}
            </button>
          ))}
        </div>
      )}

      <div className="shrink-0 p-4 bg-background border-t border-border pb-safe">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          
          {/* IMAGE UPLOAD BUTTON */}
          <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-secondary text-foreground hover:bg-secondary/80 transition-colors">
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
          </label>

          <input
            type="text"
            value={newMessage}
            onChange={(e) => { setNewMessage(e.target.value); handleTyping(); }}
            placeholder="Type a message..."
            className="flex-1 rounded-full border border-border bg-secondary px-5 py-3 text-sm text-foreground focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
          />
          <button 
            type="submit" 
            disabled={!newMessage.trim() || sending}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors shadow-sm"
          >
            {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 ml-0.5" />}
          </button>
        </form>
      </div>
    </div>
  );
}