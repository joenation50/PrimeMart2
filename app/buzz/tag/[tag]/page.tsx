'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import {
  Loader2, ArrowLeft, Hash, Flame, Heart, MessageSquare,
} from 'lucide-react';
import { formatDate } from '@/lib/format';

export default function BuzzTagPage() {
  const params = useParams();
  const router = useRouter();
  const tag = (params.tag as string) || '';

  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      const supabase = createBrowserSupabase();

      // Match posts containing "#tag" (case-insensitive)
      const { data: postsData } = await supabase
        .from('buzz_posts')
        .select('*')
        .ilike('content', `%#${tag}%`)
        .order('created_at', { ascending: false })
        .limit(50);

      const raw = (postsData || []) as any[];

      if (raw.length === 0) {
        setPosts([]);
        setLoading(false);
        return;
      }

      const userIds = Array.from(new Set(raw.map((p) => p.user_id).filter(Boolean)));
      const { data: usersData } = await supabase
        .from('users')
        .select('id, name, role, verification_level, avatar_url, store_slug, seller_code, seller_profiles(business_name, logo_url)')
        .in('id', userIds);

      const map: Record<string, any> = {};
      (usersData || []).forEach((u: any) => { map[u.id] = u; });

      const merged = raw.map((p) => ({ ...p, author: map[p.user_id] || null }));
      setPosts(merged);
      setLoading(false);
    }

    if (tag) load();
  }, [tag]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <button
            onClick={() => router.back()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-secondary transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-500">
              <Hash className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-black text-foreground">
                #{tag}
              </h1>
              <p className="text-[11px] font-medium text-muted-foreground">
                {posts.length} {posts.length === 1 ? 'post' : 'posts'}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-4">
        {posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-border bg-card py-16 px-6 text-center">
            <div className="mb-4 grid h-20 w-20 place-items-center rounded-full bg-secondary">
              <Hash className="h-10 w-10 text-muted-foreground/50" />
            </div>
            <h2 className="mb-1 text-lg font-black text-foreground">
              No posts with #{tag}
            </h2>
            <p className="text-sm text-muted-foreground max-w-xs mb-6">
              Be the first to use this hashtag on PrimeMart.
            </p>
            <Link
              href="/buzz"
              className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
            >
              Go to Buzz
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => {
              const author = post.author || {};
              const profile = Array.isArray(author.seller_profiles)
                ? author.seller_profiles[0]
                : author.seller_profiles;
              const displayName = profile?.business_name || author.name || 'User';
              const avatar = profile?.logo_url || author.avatar_url;

              return (
                <div
                  key={post.id}
                  className="bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-primary/30 transition-all"
                >
                  <div className="flex items-center justify-between mb-3">
                    <Link
                      href={`/buzz/profile/${post.user_id}`}
                      className="flex items-center gap-3 hover:opacity-80"
                    >
                      <div className="relative h-10 w-10 rounded-full bg-secondary overflow-hidden border border-border">
                        {avatar ? (
                          <Image src={avatar} alt="User" fill className="object-cover" />
                        ) : (
                          <span className="font-bold flex items-center justify-center h-full">
                            {displayName.charAt(0)}
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-foreground text-sm">
                          {displayName}
                        </h3>
                        <p className="text-[10px] text-muted-foreground">
                          {formatDate(post.created_at)}
                        </p>
                      </div>
                    </Link>
                    <Flame className="h-4 w-4 text-orange-500" />
                  </div>

                  <p className="text-sm text-foreground whitespace-pre-wrap mb-3 leading-relaxed break-words">
                    {post.content}
                  </p>

                  {post.image_url && (
                    <div className="relative w-full aspect-video rounded-xl overflow-hidden mb-3 border border-border">
                      <Image src={post.image_url} alt="Buzz" fill className="object-cover" />
                    </div>
                  )}

                  <div className="flex items-center gap-4 border-t border-border pt-3 text-xs font-bold text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5" /> 0
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" /> 0
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}