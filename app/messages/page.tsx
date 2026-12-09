'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { 
  Loader2, ArrowLeft, MessageSquare, Search, X, CheckCheck, Check, 
  Plus, Pin, BellOff, Archive, Edit, Trash2
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

function formatWhatsAppTime(dateString: string) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 3600 * 24));
  if (diffDays === 0) return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return date.toLocaleDateString('en-US', { weekday: 'short' });
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export default function InboxPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'buying' | 'selling' | 'archived'>('all');

  useEffect(() => {
    const supabase = createBrowserSupabase();
    let channel: any = null;

    async function loadInbox() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setCurrentUser(user);

      await fetchConversations(user.id, supabase);

      channel = supabase.channel('inbox_updates')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => fetchConversations(user.id, supabase))
        .subscribe();
    }
    loadInbox();
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [router]);

  async function fetchConversations(userId: string, supabase: any) {
    const { data: convosData } = await supabase
      .from('conversations')
      .select(`
        *,
        buyer:buyer_id(id, name, role, store_slug, seller_code, last_active_at, seller_profiles(business_name, logo_url)),
        seller:seller_id(id, name, role, store_slug, seller_code, last_active_at, seller_profiles(business_name, logo_url)),
        listing:listing_id(id, title, images)
      `)
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
      .order('is_pinned', { ascending: false })
      .order('last_message_at', { ascending: false });

    const convos = (convosData || []) as any[];
    if (convos.length === 0) { setConversations([]); setLoading(false); return; }

    const convoIds = convos.map(c => c.id);

    const [messagesRes, unreadRes] = await Promise.all([
      supabase.from('messages').select('*').in('conversation_id', convoIds).order('created_at', { ascending: false }),
      supabase.from('messages').select('conversation_id').in('conversation_id', convoIds).eq('is_read', false).neq('sender_id', userId)
    ]);

    const messages = (messagesRes.data || []) as any[];
    const unreadData = (unreadRes.data || []) as any[];

    const merged = convos.map(chat => {
      const chatMsgs = messages.filter(m => m.conversation_id === chat.id);
      const lastMsg = chatMsgs[0] || null;
      const unreadCount = unreadData.filter(u => u.conversation_id === chat.id).length;
      return {
        ...chat,
        lastMessage: lastMsg,
        unreadCount,
        isLastMsgMine: lastMsg?.sender_id === userId,
        isLastMsgRead: lastMsg?.sender_id === userId ? lastMsg.is_read : false
      };
    });

    setConversations(merged);
    setLoading(false);
  }

  // Toggle Pin/Archive
  async function togglePin(chatId: string, currentlyPinned: boolean) {
    const supabase = createBrowserSupabase();
    setConversations(prev => prev.map(c => c.id === chatId ? { ...c, is_pinned: !currentlyPinned } : c));
    await supabase.from('conversations').update({ is_pinned: !currentlyPinned }).eq('id', chatId);
  }

  async function toggleArchive(chatId: string, currentlyArchived: boolean) {
    const supabase = createBrowserSupabase();
    setConversations(prev => prev.filter(c => c.id !== chatId));
    await supabase.from('conversations').update({ is_archived: !currentlyArchived }).eq('id', chatId);
  }

  const filteredConversations = useMemo(() => {
    return conversations.filter(chat => {
      if (activeTab === 'archived' && !chat.is_archived) return false;
      if (activeTab !== 'archived' && chat.is_archived) return false;
      
      if (activeTab === 'unread' && chat.unreadCount === 0) return false;
      if (activeTab === 'buying' && chat.buyer_id !== currentUser?.id) return false;
      if (activeTab === 'selling' && chat.seller_id !== currentUser?.id) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const isBuyer = chat.buyer_id === currentUser?.id;
      const other = isBuyer ? chat.seller : chat.buyer;
      const otherProfile = Array.isArray(other?.seller_profiles) ? other.seller_profiles[0] : other?.seller_profiles;
      
      return (
        (otherProfile?.business_name || other?.name || '').toLowerCase().includes(q) ||
        (chat.listing?.title || '').toLowerCase().includes(q) ||
        (chat.lastMessage?.content || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, activeTab, searchQuery, currentUser]);

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-xl border-b border-border/50">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => router.back()} className="p-2 -ml-2 rounded-full hover:bg-secondary"><ArrowLeft className="h-5 w-5" /></button>
            <h1 className="text-xl font-bold">Chats</h1>
          </div>
          <button className="p-2 rounded-full hover:bg-secondary text-primary"><Edit className="h-5 w-5" /></button>
        </div>

        <div className="px-4 pb-3">
          <div className="relative flex items-center w-full h-10 rounded-xl bg-secondary border border-border focus-within:border-primary/50">
            <Search className="absolute left-3 h-4 w-4 text-muted-foreground" />
            <input type="text" placeholder="Search chats..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full h-full bg-transparent pl-9 pr-9 text-sm focus:outline-none" />
            {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-2 p-1 bg-border/50 rounded-full"><X className="h-3 w-3" /></button>}
          </div>
        </div>

        <div className="flex px-4 gap-2 pb-3 overflow-x-auto [scrollbar-width:none]">
          {['all', 'unread', 'buying', 'selling', 'archived'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab as any)} className={cn("px-4 py-1.5 rounded-full text-xs font-bold capitalize transition-all", activeTab === tab ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-secondary/80")}>
              {tab}
            </button>
          ))}
        </div>
      </header>

      <div className="max-w-2xl mx-auto">
        {filteredConversations.length === 0 ? (
          <div className="text-center py-24 px-6 text-muted-foreground">
            <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p className="text-lg font-bold">No chats found</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {filteredConversations.map(chat => {
              const isBuyer = chat.buyer_id === currentUser.id;
              const other = isBuyer ? chat.seller : chat.buyer;
              const otherProfile = Array.isArray(other?.seller_profiles) ? other.seller_profiles[0] : other?.seller_profiles;
              const name = otherProfile?.business_name || other?.name || 'User';
              const avatar = otherProfile?.logo_url;
              
              let preview = chat.lastMessage?.content || 'Started chat';
              if (preview.startsWith('http')) preview = '📷 Image';

              return (
                <div key={chat.id} className="group relative flex items-center gap-3 px-4 py-3 hover:bg-secondary/30 transition-colors border-b border-border/30">
                  
                  {/* Swipe Actions (Desktop Hover) */}
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-2 bg-background/90 backdrop-blur rounded-xl p-1 shadow-sm border border-border">
                    <button onClick={() => togglePin(chat.id, chat.is_pinned)} className={cn("p-2 rounded-lg", chat.is_pinned ? "text-primary bg-primary/10" : "text-muted-foreground hover:bg-secondary")}><Pin className="h-4 w-4" /></button>
                    <button onClick={() => toggleArchive(chat.id, chat.is_archived)} className="p-2 rounded-lg text-muted-foreground hover:bg-secondary"><Archive className="h-4 w-4" /></button>
                  </div>

                  <Link href={`/messages/${chat.id}`} className="relative h-14 w-14 shrink-0 rounded-full border border-border overflow-hidden bg-secondary">
                    {avatar ? <Image src={avatar} alt={name} fill className="object-cover" /> : <span className="flex items-center justify-center h-full font-bold text-lg">{name.charAt(0)}</span>}
                  </Link>

                  <Link href={`/messages/${chat.id}`} className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-1">
                      <h3 className={cn("truncate text-[15px] flex items-center gap-1", chat.unreadCount > 0 ? "font-black" : "font-bold")}>
                        {name}
                        {chat.is_pinned && <Pin className="h-3 w-3 text-primary fill-primary/20 rotate-45" />}
                      </h3>
                      <span className={cn("text-[10px]", chat.unreadCount > 0 ? "text-primary font-bold" : "text-muted-foreground")}>{formatWhatsAppTime(chat.last_message_at)}</span>
                    </div>
                    
                    <div className="flex justify-between items-center gap-2">
                      <p className={cn("text-[13px] truncate flex-1 flex items-center gap-1", chat.unreadCount > 0 ? "text-foreground font-medium" : "text-muted-foreground")}>
                        {chat.isLastMsgMine && (
                          chat.isLastMsgRead ? <CheckCheck className="h-3.5 w-3.5 text-blue-500 shrink-0" /> : <Check className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        )}
                        {preview}
                      </p>
                      {chat.unreadCount > 0 && (
                        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{chat.unreadCount}</span>
                      )}
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}