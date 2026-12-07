'use client';

import { useState, useEffect } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { Search, ArrowLeft, Loader2, Store, CheckCircle2, User } from 'lucide-react';
import Image from 'next/image';

export default function NewMessagePage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [startingChat, setStartingChat] = useState<string | null>(null);

  useEffect(() => {
    async function getUser() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setCurrentUser(user);
    }
    getUser();
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }

      setLoading(true);
      const supabase = createBrowserSupabase();
      
      try {
        // 1. Search by User Name
        const { data: nameMatches } = await supabase
          .from('users')
          .select('id')
          .ilike('name', `%${query.trim()}%`)
          .neq('id', currentUser?.id)
          .limit(10);

        // 2. Search by Business Name (seller_profiles)
        const { data: businessMatches } = await supabase
          .from('seller_profiles')
          .select('user_id')
          .ilike('business_name', `%${query.trim()}%`)
          .limit(10);

        // 3. Combine and remove duplicates
        const userIds = new Set([
          ...(nameMatches?.map(u => u.id) || []),
          ...(businessMatches?.map(p => p.user_id) || [])
        ]);

        if (userIds.size > 0) {
          // 4. Fetch full details for the matched users
          const { data: finalResults } = await supabase
            .from('users')
            .select(`
              id, name, role, verification_level, avatar_url,
              seller_profiles(business_name, logo_url, based_city)
            `)
            .in('id', Array.from(userIds));

          setResults(finalResults || []);
        } else {
          setResults([]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [query, currentUser]);

  async function handleStartChat(targetUser: any) {
    setStartingChat(targetUser.id);
    const supabase = createBrowserSupabase();

    const { data: existingChat } = await supabase
      .from('conversations')
      .select('id')
      .or(`and(buyer_id.eq.${currentUser.id},seller_id.eq.${targetUser.id}),and(buyer_id.eq.${targetUser.id},seller_id.eq.${currentUser.id})`)
      .is('listing_id', null)
      .maybeSingle();

    if (existingChat) {
      router.push(`/messages/${existingChat.id}`);
      return;
    }

    const { data: newChat, error } = await supabase
      .from('conversations')
      .insert({
        buyer_id: currentUser.id,
        seller_id: targetUser.id,
        listing_id: null
      })
      .select('id')
      .single();

    if (error) {
      alert("Could not start chat: " + error.message);
      setStartingChat(null);
      return;
    }

    router.push(`/messages/${newChat.id}`);
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center gap-3 bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-secondary transition-colors">
          <ArrowLeft className="h-5 w-5 text-foreground" />
        </button>
        <h1 className="text-xl font-bold text-foreground">New Message</h1>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-6">
        <div className="relative flex items-center w-full h-14 rounded-2xl bg-card border border-border focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20 transition-all mb-6 shadow-sm">
          <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
          <input 
            type="text" 
            placeholder="Search by name or business name..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full h-full bg-transparent pl-12 pr-4 text-foreground placeholder:text-muted-foreground focus:outline-none text-sm font-medium" 
          />
          {loading && <Loader2 className="absolute right-4 h-5 w-5 animate-spin text-primary" />}
        </div>

        {query.length >= 2 && !loading && results.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <User className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>No users found matching "{query}"</p>
          </div>
        )}

        {results.length > 0 && (
          <div className="space-y-2">
            {results.map((user) => {
              const profile = Array.isArray(user.seller_profiles) ? user.seller_profiles[0] : user.seller_profiles;
              const displayName = profile?.business_name || user.name || 'User';
              const avatar = profile?.logo_url || user.avatar_url;
              const isVerified = user.verification_level === 'verified';
              const isStore = user.role === 'seller' || user.role === 'admin';

              return (
                <button
                  key={user.id}
                  onClick={() => handleStartChat(user)}
                  disabled={startingChat === user.id}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl bg-card border border-border hover:bg-secondary/50 transition-all text-left shadow-sm disabled:opacity-50"
                >
                  <div className="relative h-14 w-14 shrink-0 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                    {avatar ? (
                      <Image src={avatar} alt={displayName} fill className="object-cover" />
                    ) : (
                      <span className="font-bold text-lg text-muted-foreground">{displayName.charAt(0)}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <h3 className="font-bold text-foreground truncate">{displayName}</h3>
                      {isVerified && <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />}
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      {isStore ? <Store className="h-3 w-3" /> : <User className="h-3 w-3" />}
                      {isStore ? (profile?.based_city || 'Verified Store') : 'PrimeMart User'}
                    </p>
                  </div>
                  {startingChat === user.id && <Loader2 className="h-5 w-5 animate-spin text-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}