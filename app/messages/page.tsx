'use client';

import { useEffect, useState, useMemo } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { 
  Loader2, ArrowLeft, MessageSquare, Store, Search, X, 
  CheckCheck, Check, Plus, User as UserIcon, ImageIcon
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

// Helper to format time exactly like WhatsApp
function formatWhatsAppTime(dateString: string) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 3600 * 24));

  if (diffDays === 0) {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  } else {
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }
}

// Helper to check if user is online (active in last 5 mins)
function isUserOnline(lastActiveAt: string | null | undefined) {
  if (!lastActiveAt) return false;
  const lastActive = new Date(lastActiveAt).getTime();
  const now = new Date().getTime();
  return (now - lastActive) < 5 * 60 * 1000; // 5 minutes
}

export default function InboxPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  // UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'buying' | 'selling'>('all');

  useEffect(() => {
    const supabase = createBrowserSupabase();
    let channel: any = null;

    async function loadInbox() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setCurrentUser(user);

      await fetchConversations(user.id, supabase);

      // REALTIME LISTENER (WhatsApp Level)
      channel = supabase.channel('inbox_updates')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
          fetchConversations(user.id, supabase);
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, () => {
          fetchConversations(user.id, supabase);
        })
        .subscribe();
    }

    loadInbox();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  async function fetchConversations(userId: string, supabase: any) {
    // 1. Fetch base conversations
    const { data: convosData, error } = await supabase
      .from('conversations')
      .select(`
        *,
        buyer:buyer_id(id, name, role, store_slug, seller_code, last_active_at, seller_profiles(business_name, logo_url)),
        seller:seller_id(id, name, role, store_slug, seller_code, last_active_at, seller_profiles(business_name, logo_url)),
        listing:listing_id(id, title, images)
      `)
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
      .order('last_message_at', { ascending: false });

    if (error || !convosData) {
      setLoading(false);
      return;
    }

    // ✅ Explicit cast — prevents "Parameter implicitly has 'any' type" build error
    const convos = convosData as any[];

    if (convos.length === 0) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const convoIds = convos.map((c: any) => c.id);

    // 2. Fetch the latest message for each conversation
    const { data: messagesData } = await supabase
      .from('messages')
      .select('*')
      .in('conversation_id', convoIds)
      .order('created_at', { ascending: false });

    const messages = (messagesData || []) as any[];

    // 3. Fetch unread counts per conversation
    const { data: unreadDataRaw } = await supabase
      .from('messages')
      .select('conversation_id')
      .in('conversation_id', convoIds)
      .eq('is_read', false)
      .neq('sender_id', userId);

    const unreadData = (unreadDataRaw || []) as any[];

    // Merge all data together
    const mergedData = convos.map((chat: any) => {
      const chatMessages = messages.filter((m: any) => m.conversation_id === chat.id);
      const lastMsg = chatMessages[0] || null;
      
      // Count unread for this specific chat
      const unreadCount = unreadData.filter((u: any) => u.conversation_id === chat.id).length;
      
      // Determine if the last message was sent by me, and if it's read
      const isLastMsgMine = lastMsg?.sender_id === userId;
      const isLastMsgRead = isLastMsgMine ? lastMsg.is_read : false;

      return {
        ...chat,
        lastMessage: lastMsg,
        unreadCount,
        isLastMsgMine,
        isLastMsgRead
      };
    });

    setConversations(mergedData);
    setLoading(false);
  }

  // Filter conversations based on Search and Tabs
  const filteredConversations = useMemo(() => {
    return conversations.filter((chat: any) => {
      // 1. Tab Filter
      if (activeTab === 'buying' && chat.buyer_id !== currentUser?.id) return false;
      if (activeTab === 'selling' && chat.seller_id !== currentUser?.id) return false;

      // 2. Search Filter
      if (!searchQuery.trim()) return true;
      const lowerQuery = searchQuery.toLowerCase();
      
      const isBuyer = chat.buyer_id === currentUser?.id;
      const otherPerson = isBuyer ? chat.seller : chat.buyer;
      const otherProfile = Array.isArray(otherPerson?.seller_profiles) ? otherPerson.seller_profiles[0] : otherPerson?.seller_profiles;
      
      const nameMatch = (otherProfile?.business_name || otherPerson?.name || '').toLowerCase().includes(lowerQuery);
      const listingMatch = (chat.listing?.title || '').toLowerCase().includes(lowerQuery);
      const messageMatch = (chat.lastMessage?.content || '').toLowerCase().includes(lowerQuery);

      return nameMatch || listingMatch || messageMatch;
    });
  }, [conversations, activeTab, searchQuery, currentUser]);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      
      {/* STICKY HEADER */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-xl border-b border-border/50">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => router.back()} className="p-2 -ml-2 rounded-full hover:bg-secondary transition-colors">
              <ArrowLeft className="h-5 w-5 text-foreground" />
            </button>
            <h1 className="text-xl font-bold text-foreground">Chats</h1>
          </div>
          <button onClick={() => router.push('/search')} className="p-2 rounded-full hover:bg-secondary text-primary transition-colors">
            <Plus className="h-6 w-6" />
          </button>
        </div>

        {/* SEARCH BAR */}
        <div className="px-4 pb-3">
          <div className="relative flex items-center w-full h-10 rounded-xl bg-secondary border border-border focus-within:border-primary/50 transition-all">
            <Search className="absolute left-3 h-4 w-4 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Search messages or contacts..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-full bg-transparent pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2 p-1 rounded-full bg-border text-muted-foreground hover:bg-border/80">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* TABS */}
        <div className="flex px-4 gap-2 pb-3 overflow-x-auto [scrollbar-width:none]">
          {[
            { id: 'all', label: 'All' },
            { id: 'buying', label: 'Buying' },
            { id: 'selling', label: 'Selling' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "px-4 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap",
                activeTab === tab.id 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-secondary text-muted-foreground hover:bg-secondary/80"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* CHAT LIST */}
      <div className="max-w-2xl mx-auto mt-2">
        {filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
            <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-secondary">
              <MessageSquare className="h-10 w-10 text-muted-foreground opacity-50" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">
              {searchQuery || activeTab !== 'all' ? 'No chats found' : 'No messages yet'}
            </h2>
            <p className="text-sm text-muted-foreground max-w-[280px]">
              {searchQuery || activeTab !== 'all' 
                ? 'Try adjusting your search or filters.' 
                : 'When you message a seller or buyer, your chats will appear here.'}
            </p>
            {(searchQuery || activeTab !== 'all') && (
              <button 
                onClick={() => { setSearchQuery(''); setActiveTab('all'); }} 
                className="mt-6 text-sm font-bold text-primary hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col">
            {filteredConversations.map((chat: any) => {
              const isBuyer = chat.buyer_id === currentUser.id;
              const otherPerson = isBuyer ? chat.seller : chat.buyer;
              const otherProfile = Array.isArray(otherPerson?.seller_profiles) ? otherPerson.seller_profiles[0] : otherPerson?.seller_profiles;
              
              const displayName = otherProfile?.business_name || otherPerson?.name || 'Deleted User';
              const avatar = otherProfile?.logo_url;
              const listingImage = chat.listing?.images?.[0];
              
              // Online Status
              const isOnline = isUserOnline(otherPerson?.last_active_at);
              
              // Routing
              const isStore = otherPerson?.role === 'seller' || otherPerson?.role === 'admin';
              const profileLink = isStore 
                ? `/store/${otherPerson?.store_slug || otherPerson?.seller_code || otherPerson?.id}` 
                : `/buzz/profile/${otherPerson?.id}`;

              // Message Preview text
              let previewText = chat.lastMessage?.content || 'Started a conversation';
              if (previewText.startsWith('http')) previewText = '📷 Image';
              
              return (
                <div key={chat.id} className="flex items-center gap-3 px-4 py-3 hover:bg-secondary/40 transition-colors group cursor-pointer border-b border-border/30">
                  
                  {/* CLICKABLE AVATAR WITH ONLINE STATUS */}
                  <Link href={profileLink} className="relative h-14 w-14 shrink-0 rounded-full flex items-center justify-center">
                    <div className="relative w-full h-full rounded-full overflow-hidden bg-secondary border border-border">
                      {avatar ? (
                        <Image src={avatar} alt={displayName} fill className="object-cover" />
                      ) : (
                        <span className="font-bold text-lg text-muted-foreground flex items-center justify-center h-full">{displayName.charAt(0)}</span>
                      )}
                    </div>
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-green-500 border-2 border-background"></span>
                    )}
                  </Link>

                  {/* CHAT DETAILS */}
                  <Link href={`/messages/${chat.id}`} className="flex-1 min-w-0 flex flex-col justify-center">
                    <div className="flex justify-between items-center mb-1">
                      <h3 className={cn("truncate text-[15px]", chat.unreadCount > 0 ? "font-black text-foreground" : "font-bold text-foreground")}>
                        {displayName}
                      </h3>
                      <span className={cn("text-[10px] whitespace-nowrap ml-2", chat.unreadCount > 0 ? "text-primary font-bold" : "text-muted-foreground font-medium")}>
                        {formatWhatsAppTime(chat.last_message_at)}
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between gap-2">
                      <p className={cn("text-[13px] truncate flex-1", chat.unreadCount > 0 ? "text-foreground font-medium" : "text-muted-foreground")}>
                        {/* Read Receipts Indicator */}
                        {chat.isLastMsgMine && chat.lastMessage && (
                          <span className="inline-flex items-center mr-1 -mt-0.5">
                            {chat.isLastMsgRead ? (
                              <CheckCheck className="h-3.5 w-3.5 text-blue-500" />
                            ) : (
                              <Check className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </span>
                        )}
                        {previewText}
                      </p>

                      {/* UNREAD BADGE */}
                      {chat.unreadCount > 0 && (
                        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground shadow-sm">
                          {chat.unreadCount}
                        </span>
                      )}
                    </div>

                    {/* LISTING CONTEXT */}
                    <div className="flex items-center gap-1.5 mt-1">
                      <Store className="h-3 w-3 text-muted-foreground shrink-0" />
                      <p className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                        {chat.listing ? `Re: ${chat.listing.title}` : 'General Inquiry'}
                      </p>
                    </div>
                  </Link>

                  {/* PRODUCT THUMBNAIL LINK */}
                  {listingImage && (
                    <Link href={chat.listing ? `/listing/${chat.listing.id}` : '#'} className="relative h-12 w-12 rounded-lg overflow-hidden shrink-0 border border-border hidden sm:block hover:ring-2 ring-primary/50 transition-all ml-2">
                      <Image src={listingImage} alt="Item" fill className="object-cover" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}