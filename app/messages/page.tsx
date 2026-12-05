'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, MessageSquare, Store, Plus } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';

export default function InboxPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    async function loadInbox() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setCurrentUser(user);

      const { data } = await supabase
        .from('conversations')
        .select(`
          *,
          buyer:buyer_id(id, name, seller_profiles(business_name, logo_url)),
          seller:seller_id(id, name, seller_profiles(business_name, logo_url)),
          listing:listing_id(id, title, images)
        `)
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .order('last_message_at', { ascending: false });

      setConversations(data || []);
      setLoading(false);
    }
    loadInbox();
  }, [router]);

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </button>
          <h1 className="text-xl font-bold text-foreground">Messages</h1>
        </div>
        
        {/* NEW MESSAGE BUTTON */}
        <Link href="/messages/new" className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm">
          <Plus className="h-5 w-5" />
        </Link>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-6">
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
              <MessageSquare className="h-10 w-10 text-muted-foreground opacity-50" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">No messages yet</h2>
            <p className="text-sm text-muted-foreground max-w-[250px] mb-6">Start a conversation by searching for a store or user.</p>
            <Link href="/messages/new" className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm">
              Find Someone to Message
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {conversations.map((chat) => {
              const isBuyer = chat.buyer_id === currentUser.id;
              const otherPerson = isBuyer ? chat.seller : chat.buyer;
              const otherProfile = Array.isArray(otherPerson?.seller_profiles) ? otherPerson.seller_profiles[0] : otherPerson?.seller_profiles;
              const displayName = otherProfile?.business_name || otherPerson?.name || 'User';
              const avatar = otherProfile?.logo_url;
              const listingImage = chat.listing?.images?.[0];

              return (
                <Link 
                  key={chat.id} 
                  href={`/messages/${chat.id}`}
                  className="flex items-center gap-4 p-4 rounded-2xl bg-card border border-border hover:bg-secondary/50 transition-all shadow-sm group"
                >
                  <div className="relative h-14 w-14 shrink-0 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border group-hover:border-primary/50 transition-colors">
                    {avatar ? (
                      <Image src={avatar} alt={displayName} fill className="object-cover" />
                    ) : (
                      <span className="font-bold text-lg text-muted-foreground">{displayName.charAt(0)}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <h3 className="font-bold text-foreground truncate">{displayName}</h3>
                      <span className="text-[10px] text-muted-foreground font-medium">{formatDate(chat.last_message_at)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                      <Store className="h-3 w-3 shrink-0" />
                      {chat.listing ? `Regarding: ${chat.listing.title}` : 'General Inquiry'}
                    </p>
                  </div>
                  {listingImage && (
                    <div className="relative h-12 w-12 rounded-lg overflow-hidden shrink-0 border border-border hidden sm:block">
                      <Image src={listingImage} alt="Item" fill className="object-cover" />
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}