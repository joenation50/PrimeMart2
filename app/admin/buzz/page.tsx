'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { Loader2, Flame, Trash2, AlertCircle, ShieldCheck, User, CheckCircle2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { formatDate } from '@/lib/format';

export default function AdminBuzzPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetchPosts();
  }, []);

  async function fetchPosts() {
    const supabase = createBrowserSupabase();
    const { data } = await supabase
      .from('buzz_posts')
      .select(`
        *,
        users(name, role, verification_level, seller_profiles(business_name, logo_url))
      `)
      .order('created_at', { ascending: false });

    setPosts(data || []);
    setLoading(false);
  }

  async function handleDelete(postId: string) {
    if (!confirm('Are you sure you want to permanently delete this Buzz post?')) return;
    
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

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div>
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-orange-500/10 rounded-xl"><Flame className="h-6 w-6 text-orange-500" /></div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Buzz Feed Moderation</h1>
          <p className="text-sm text-muted-foreground">Monitor and remove inappropriate community posts.</p>
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-foreground">No Buzz posts yet</h2>
          <p className="text-muted-foreground mt-2">When users post updates, they will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {posts.map((post) => {
            const profile = Array.isArray(post.users?.seller_profiles) ? post.users.seller_profiles[0] : post.users?.seller_profiles;
            const authorName = profile?.business_name || post.users?.name || 'User';
            
            return (
              <div key={post.id} className="glass-card rounded-2xl p-5 flex flex-col md:flex-row gap-5">
                {/* Author Info */}
                <div className="flex items-start gap-4 md:w-1/3 shrink-0">
                  <div className="relative h-12 w-12 shrink-0 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                    {profile?.logo_url ? (
                      <Image src={profile.logo_url} alt={authorName} fill className="object-cover" />
                    ) : (
                      <span className="font-bold text-muted-foreground">{authorName.charAt(0)}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground flex items-center gap-1">
                      {authorName} 
                      {post.users?.verification_level === 'verified' && <ShieldCheck className="h-3.5 w-3.5 text-primary" />}
                    </h3>
                    <p className="text-xs text-muted-foreground capitalize flex items-center gap-1 mt-1">
                      <User className="h-3 w-3" /> {post.users?.role}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1">{formatDate(post.created_at)}</p>
                  </div>
                </div>

                {/* Post Content */}
                <div className="flex-1">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{post.content}</p>
                  {post.image_url && (
                    <div className="relative w-full max-w-sm aspect-video rounded-xl overflow-hidden mt-3 border border-border">
                      <Image src={post.image_url} alt="Buzz attachment" fill className="object-cover" />
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="shrink-0 flex items-start">
                  <button 
                    onClick={() => handleDelete(post.id)}
                    disabled={deletingId === post.id}
                    className="p-3 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors disabled:opacity-50"
                    title="Delete Post"
                  >
                    {deletingId === post.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}