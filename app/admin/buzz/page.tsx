'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import {
  Loader2, Flame, Trash2, AlertCircle, ShieldCheck, User,
  CheckCircle2, RefreshCw,
} from 'lucide-react';
import Image from 'next/image';
import { formatDate } from '@/lib/format';

export default function AdminBuzzPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchPosts();
    const supabase = createBrowserSupabase();
    const channel = supabase
      .channel('admin_buzz_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'buzz_posts' }, () => fetchPosts(true))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchPosts(silent = false) {
    if (silent) setRefreshing(true); else setLoading(true);
    setError(null);

    const supabase = createBrowserSupabase();

    // Step 1: fetch raw posts (no nested join — avoids RLS/ambiguity failures)
    const { data: postsData, error: postsError } = await supabase
      .from('buzz_posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (postsError) {
      setError(`Could not load posts: ${postsError.message}`);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const raw = (postsData || []) as any[];
    if (raw.length === 0) {
      setPosts([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    // Step 2: fetch authors separately (safe against the join bug)
    const userIds = Array.from(new Set(raw.map((p) => p.user_id).filter(Boolean)));
    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('id, name, role, verification_level, seller_profiles(business_name, logo_url)')
      .in('id', userIds);

    if (usersError) {
      // non-fatal — posts still show with fallback author
      console.warn('Author info failed to load:', usersError.message);
    }

    const map: Record<string, any> = {};
    (usersData || []).forEach((u: any) => { map[u.id] = u; });

    setPosts(raw.map((p) => ({ ...p, users: map[p.user_id] || null })));
    setLoading(false);
    setRefreshing(false);
  }

  async function handleDelete(postId: string) {
    if (!confirm('Delete this Buzz post permanently? This cannot be undone.')) return;

    setDeletingId(postId);
    setError(null);
    const supabase = createBrowserSupabase();

    const { error } = await supabase.from('buzz_posts').delete().eq('id', postId);

    if (error) {
      setError(
        `Delete failed: ${error.message}\n\n` +
        `If this is a permissions error, run the "Admins can delete buzz posts" ` +
        `RLS policy in Supabase SQL editor.`
      );
    } else {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    }
    setDeletingId(null);
  }

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-orange-500/10 rounded-xl"><Flame className="h-6 w-6 text-orange-500" /></div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Buzz Feed Moderation</h1>
            <p className="text-sm text-muted-foreground">
              Monitor and remove inappropriate community posts · {posts.length} total
            </p>
          </div>
        </div>
        <button
          onClick={() => fetchPosts(true)}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-bold text-foreground hover:bg-secondary transition-colors w-fit disabled:opacity-50"
        >
          {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-2 rounded-xl bg-red-500/10 p-4 text-red-500 border border-red-500/20">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-bold">Something went wrong</p>
            <p className="text-xs font-mono mt-1 whitespace-pre-wrap break-words">{error}</p>
          </div>
        </div>
      )}

      {posts.length === 0 && !error ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-foreground">No Buzz posts yet</h2>
          <p className="text-muted-foreground mt-2">
            When users post updates, they will appear here automatically.
          </p>
        </div>
      ) : posts.length === 0 ? null : (
        <div className="grid gap-4">
          {posts.map((post) => {
            const profile = Array.isArray(post.users?.seller_profiles)
              ? post.users.seller_profiles[0]
              : post.users?.seller_profiles;
            const authorName = profile?.business_name || post.users?.name || 'Unknown user';

            return (
              <div key={post.id} className="glass-card rounded-2xl p-5 flex flex-col md:flex-row gap-5">
                <div className="flex items-start gap-4 md:w-1/3 shrink-0">
                  <div className="relative h-12 w-12 shrink-0 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                    {profile?.logo_url ? (
                      <Image src={profile.logo_url} alt={authorName} fill className="object-cover" />
                    ) : (
                      <span className="font-bold text-muted-foreground">{authorName.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-foreground flex items-center gap-1">
                      {authorName}
                      {post.users?.verification_level === 'verified' && (
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      )}
                    </h3>
                    <p className="text-xs text-muted-foreground capitalize flex items-center gap-1 mt-1">
                      <User className="h-3 w-3" /> {post.users?.role || 'user'}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1">{formatDate(post.created_at)}</p>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                    {post.content}
                  </p>
                  {post.image_url && (
                    <div className="relative w-full max-w-sm aspect-video rounded-xl overflow-hidden mt-3 border border-border">
                      <Image src={post.image_url} alt="Buzz attachment" fill className="object-cover" />
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex items-start">
                  <button
                    onClick={() => handleDelete(post.id)}
                    disabled={deletingId === post.id}
                    className="p-3 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors disabled:opacity-50"
                    title="Delete Post"
                  >
                    {deletingId === post.id
                      ? <Loader2 className="h-5 w-5 animate-spin" />
                      : <Trash2 className="h-5 w-5" />}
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