'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Flame, MessageSquare, CheckCircle2, Store, Calendar } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { formatDate } from '@/lib/format';

export default function PublicBuzzProfilePage() {
  const params = useParams();
  const router = useRouter();
  const userId = params.id as string;

  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProfile() {
      const supabase = createBrowserSupabase();
      
      // Fetch user data
      const { data: userData, error } = await supabase
        .from('users')
        .select(`
          id, name, role, bio, avatar_url, verification_level, created_at,
          seller_profiles(business_name, logo_url, based_city)
        `)
        .eq('id', userId)
        .single();

      if (error || !userData) {
        router.replace('/marketplace');
        return;
      }
      setProfile(userData);

      // Fetch user's posts
      const { data: userPosts } = await supabase
        .from('buzz_posts')
        .select(`*, buzz_comments(count)`)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      setPosts(userPosts || []);
      setLoading(false);
    }
    fetchProfile();
  }, [userId, router]);

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const sellerProfile = Array.isArray(profile?.seller_profiles) ? profile.seller_profiles[0] : profile?.seller_profiles;
  const displayName = sellerProfile?.business_name || profile.name || 'User';
  const avatar = sellerProfile?.logo_url || profile.avatar_url;
  const isStore = profile.role === 'seller' || profile.role === 'admin';

  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-50 flex items-center gap-3 bg-background/90 px-4 py-4 backdrop-blur-md border-t border-border/50">
        <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-secondary transition-colors">
          <ArrowLeft className="h-5 w-5 text-foreground" />
        </button>
        <h1 className="text-xl font-bold text-foreground">Buzz Profile</h1>
      </header>

      {/* Profile Header */}
      <div className="max-w-2xl mx-auto px-4 mt-6">
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm text-center relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-r from-orange-500/20 to-primary/20" />
          
          <div className="relative z-10 flex flex-col items-center">
            <div className="relative h-24 w-24 rounded-full bg-secondary flex items-center justify-center overflow-hidden border-4 border-background mb-4 shadow-lg">
              {avatar ? <Image src={avatar} alt={displayName} fill className="object-cover" /> : <span className="font-bold text-3xl text-muted-foreground">{displayName.charAt(0)}</span>}
            </div>

            <h2 className="text-2xl font-black text-foreground flex items-center justify-center gap-2">
              {displayName}
              {profile.verification_level === 'verified' && <CheckCircle2 className="h-5 w-5 text-primary" />}
            </h2>
            
            {isStore && sellerProfile?.based_city && (
              <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 mt-1">
                <Store className="h-4 w-4" /> {sellerProfile.based_city}
              </p>
            )}

            <div className="flex items-center gap-4 mt-4 text-xs font-bold text-muted-foreground">
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Joined {new Date(profile.created_at).getFullYear()}</span>
              <span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5 text-orange-500" /> {posts.length} Posts</span>
            </div>

            {profile.bio && (
              <p className="mt-4 text-sm text-foreground bg-secondary/50 p-4 rounded-xl w-full text-left">
                {profile.bio}
              </p>
            )}
          </div>
        </div>

        {/* User's Posts */}
        <div className="mt-8 space-y-4">
          <h3 className="font-bold text-lg mb-2 flex items-center gap-2"><Flame className="h-5 w-5 text-orange-500" /> Recent Buzz</h3>
          
          {posts.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm border border-dashed border-border rounded-xl">No posts yet.</div>
          ) : (
            posts.map(post => (
              <Link href={`/buzz/${post.id}`} key={post.id} className="block bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-primary/30 transition-colors">
                <p className="text-[10px] text-muted-foreground mb-2">{formatDate(post.created_at)}</p>
                <p className="text-sm text-foreground whitespace-pre-wrap mb-3 line-clamp-3">{post.content}</p>
                {post.image_url && <div className="relative w-full aspect-video rounded-xl overflow-hidden mb-3 border border-border"><Image src={post.image_url} alt="Buzz" fill className="object-cover" /></div>}
                <div className="flex items-center gap-4 border-t border-border pt-3">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <MessageSquare className="h-4 w-4" /> {post.buzz_comments?.[0]?.count || 0}
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}