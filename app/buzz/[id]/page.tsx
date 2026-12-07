'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Send, MessageSquare, Heart, Repeat2, Share2, CheckCircle2, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { formatDate } from '@/lib/format';

export default function BuzzDetailPage() {
  const params = useParams();
  const router = useRouter();
  const postId = params.id as string;

  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [commentInput, setCommentInput] = useState('');
  const [commenting, setCommenting] = useState(false);

  useEffect(() => {
    async function fetchPost() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      const { data, error } = await supabase
        .from('buzz_posts')
        .select(`
          *,
          users!buzz_posts_user_id_fkey(name, verification_level, seller_profiles(business_name, logo_url)),
          buzz_comments(*, users!buzz_comments_user_id_fkey(name, seller_profiles(business_name, logo_url))),
          original_post:buzz_posts!buzz_posts_repost_of_fkey(*, users!buzz_posts_user_id_fkey(name, seller_profiles(business_name, logo_url)))
        `)
        .eq('id', postId)
        .single();

      if (error || !data) {
        router.replace('/marketplace');
        return;
      }
      setPost(data);
      setLoading(false);
    }
    fetchPost();
  }, [postId, router]);

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentInput.trim() || !currentUser) return;
    setCommenting(true);
    const supabase = createBrowserSupabase();

    const { data: newComment, error } = await supabase.from('buzz_comments').insert({
      post_id: postId,
      user_id: currentUser.id,
      content: commentInput.trim()
    }).select(`*, users!buzz_comments_user_id_fkey(name, seller_profiles(business_name, logo_url))`).single();

    if (error) alert("Failed to comment: " + error.message);
    else if (newComment) {
      setPost({ ...post, buzz_comments: [...(post.buzz_comments || []), newComment] });
      setCommentInput('');
    }
    setCommenting(false);
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const pProfile = Array.isArray(post.users?.seller_profiles) ? post.users.seller_profiles[0] : post.users?.seller_profiles;
  const isRepost = !!post.repost_of;
  const displayProfile = isRepost && post.original_post ? (Array.isArray(post.original_post.users?.seller_profiles) ? post.original_post.users.seller_profiles[0] : post.original_post.users?.seller_profiles) : pProfile;
  const displayName = displayProfile?.business_name || (isRepost ? post.original_post?.users?.name : post.users?.name);
  const displayContent = isRepost ? post.original_post?.content : post.content;
  const displayImage = isRepost ? post.original_post?.image_url : post.image_url;
  const displayDate = isRepost ? post.original_post?.created_at : post.created_at;

  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-50 flex items-center gap-3 bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-secondary transition-colors">
          <ArrowLeft className="h-5 w-5 text-foreground" />
        </button>
        <h1 className="text-xl font-bold text-foreground">Post Details</h1>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-6">
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          {isRepost && (
            <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground mb-3">
              <Repeat2 className="h-4 w-4" /> Reposted by {pProfile?.business_name || post.users?.name}
            </div>
          )}
          
          <div className="flex items-center gap-3 mb-4">
            <div className="relative h-12 w-12 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
              {displayProfile?.logo_url ? <Image src={displayProfile.logo_url} alt="User" fill className="object-cover" /> : <span className="font-bold text-muted-foreground text-lg">{displayName?.charAt(0)}</span>}
            </div>
            <div>
              <h3 className="font-bold text-foreground flex items-center gap-1">
                {displayName} {post.users?.verification_level === 'verified' && <CheckCircle2 className="h-4 w-4 text-primary" />}
              </h3>
              <p className="text-xs text-muted-foreground">{formatDate(displayDate)}</p>
            </div>
          </div>

          <p className="text-base text-foreground whitespace-pre-wrap mb-4">{displayContent}</p>
          {displayImage && <div className="relative w-full aspect-video rounded-xl overflow-hidden mb-4 border border-border"><Image src={displayImage} alt="Buzz" fill className="object-cover" /></div>}

          <div className="flex items-center gap-4 border-t border-border pt-3">
            <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground"><MessageSquare className="h-4 w-4" /> {post.buzz_comments?.length || 0} Comments</span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground"><Heart className="h-4 w-4" /> Like</span>
          </div>
        </div>

        <div className="mt-8">
          <h2 className="font-bold text-lg mb-4">Comments</h2>
          
          {/* Comment Input */}
          <form onSubmit={handleComment} className="flex items-center gap-2 mb-6">
            <input 
              type="text" 
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 bg-secondary rounded-xl px-4 py-3 text-sm outline-none focus:ring-1 focus:ring-primary"
            />
            <button type="submit" disabled={commenting || !commentInput.trim()} className="p-3 bg-primary text-primary-foreground rounded-xl disabled:opacity-50">
              {commenting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            </button>
          </form>

          {/* Comment List */}
          <div className="space-y-4">
            {(post.buzz_comments || []).map((comment: any) => {
              const cProfile = Array.isArray(comment.users?.seller_profiles) ? comment.users.seller_profiles[0] : comment.users?.seller_profiles;
              return (
                <div key={comment.id} className="flex gap-3 bg-card border border-border p-4 rounded-2xl">
                  <div className="relative h-10 w-10 rounded-full bg-secondary shrink-0 flex items-center justify-center overflow-hidden border border-border">
                    {cProfile?.logo_url ? <Image src={cProfile.logo_url} alt="User" fill className="object-cover" /> : <span className="text-sm font-bold">{comment.users?.name?.charAt(0)}</span>}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground mb-1">{cProfile?.business_name || comment.users?.name}</p>
                    <p className="text-sm text-muted-foreground">{comment.content}</p>
                    <p className="text-[10px] text-muted-foreground mt-2">{formatDate(comment.created_at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}