'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, Flame, Trash2, MessageSquare, Repeat2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';

export default function SellerBuzzPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchMyBuzz() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }

      const { data } = await supabase
        .from('buzz_posts')
        .select(`*, buzz_comments(count)`)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      setPosts(data || []);
      setLoading(false);
    }
    fetchMyBuzz();
  }, [router]);

  async function handleDelete(postId: string) {
    if (!confirm('Are you sure you want to delete this post?')) return;
    setDeletingId(postId);
    
    const supabase = createBrowserSupabase();
    const { error } = await supabase.from('buzz_posts').delete().eq('id', postId);
    
    if (error) {
      alert("Failed to delete post: " + error.message);
    } else {
      setPosts(prev => prev.filter(p => p.id !== postId));
    }
    setDeletingId(null);
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <Link href="/seller" className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">My Store Buzz</h1>
        </div>
        <Link href="/marketplace" className="text-sm font-bold text-primary hover:underline">
          Go to Feed
        </Link>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-6">
        {posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card border border-border rounded-3xl shadow-sm">
            <Flame className="h-12 w-12 text-muted-foreground mb-4 opacity-30" />
            <h2 className="text-xl font-bold text-foreground mb-2">No Buzz posts yet</h2>
            <p className="text-sm text-muted-foreground max-w-xs">When you post updates or restock alerts, they will appear here.</p>
            <Link href="/marketplace" className="mt-6 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">
              Go to Marketplace
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map(post => (
              <div key={post.id} className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                {post.repost_of && (
                  <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground mb-2">
                    <Repeat2 className="h-3 w-3" /> You reposted this
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground mb-2">{formatDate(post.created_at)}</p>
                <p className="text-sm text-foreground whitespace-pre-wrap mb-3">{post.content}</p>
                {post.image_url && (
                  <div className="relative w-full max-w-sm aspect-video rounded-xl overflow-hidden mb-4 border border-border">
                    <Image src={post.image_url} alt="Buzz attachment" fill className="object-cover" />
                  </div>
                )}
                
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                    <MessageSquare className="h-4 w-4" /> {post.buzz_comments?.[0]?.count || 0} Comments
                  </div>
                  <button 
                    onClick={() => handleDelete(post.id)}
                    disabled={deletingId === post.id}
                    className="flex items-center gap-2 text-sm font-semibold text-red-500 hover:text-red-600 bg-red-500/10 hover:bg-red-500/20 px-4 py-2 rounded-xl transition-colors disabled:opacity-50"
                  >
                    {deletingId === post.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}