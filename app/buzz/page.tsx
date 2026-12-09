'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { Flame, MessageSquare, Loader2, Plus, Send, Image as ImageIcon, X, CheckCircle2, Heart, Repeat2, Share2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function BuzzPage() {
  const router = useRouter();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [buzzPosts, setBuzzPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Post Modal State
  const [showPostModal, setShowPostModal] = useState(false);
  const [buzzContent, setBuzzContent] = useState('');
  const [buzzImage, setBuzzImage] = useState<File | null>(null);
  const [buzzPreview, setBuzzPreview] = useState<string | null>(null);
  const [postingBuzz, setPostingBuzz] = useState(false);

  // Comment Modal State
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  useEffect(() => {
    fetchFeed();
  }, []);

  async function fetchFeed() {
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/login'); setLoading(false); return; }

    const { data: profile } = await supabase
      .from('users')
      .select('id, name, verification_level, avatar_url, seller_profiles(business_name, logo_url)')
      .eq('id', user.id)
      .single();
    if (profile) setUserProfile(profile);

    // Fetch posts
    const { data: postsData } = await supabase
      .from('buzz_posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);

    if (postsData && postsData.length > 0) {
      const postIds = postsData.map(p => p.id);
      const userIds = Array.from(new Set(postsData.map(p => p.user_id)));

      // Fetch Authors, Likes, and Comment Counts in parallel
      const [authorsRes, likesRes, commentsRes] = await Promise.all([
        supabase.from('users').select('id, name, verification_level, avatar_url, seller_profiles(business_name, logo_url)').in('id', userIds),
        supabase.from('buzz_likes').select('post_id, user_id').in('post_id', postIds),
        supabase.from('buzz_comments').select('post_id').in('post_id', postIds)
      ]);

      const merged = postsData.map(post => {
        const author = authorsRes.data?.find(u => u.id === post.user_id);
        const likes = likesRes.data?.filter(l => l.post_id === post.id) || [];
        const commentCount = commentsRes.data?.filter(c => c.post_id === post.id).length || 0;
        
        return { 
          ...post, 
          author, 
          likes, 
          commentCount,
          hasLiked: likes.some(l => l.user_id === user.id)
        };
      });
      setBuzzPosts(merged);
    }
    setLoading(false);
  }

  async function handlePostBuzz(e: React.FormEvent) {
    e.preventDefault();
    if ((!buzzContent.trim() && !buzzImage) || !userProfile) return;

    setPostingBuzz(true);
    const supabase = createBrowserSupabase();
    
    try {
      let uploadedImageUrl = null;
      if (buzzImage) {
        const formData = new FormData();
        formData.append('file', buzzImage);
        formData.append('upload_preset', 'primemart_preset');
        const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
        const data = await res.json();
        if (data.secure_url) uploadedImageUrl = data.secure_url;
      }

      const { data: insertedPost, error } = await supabase.from('buzz_posts').insert({
        user_id: userProfile.id,
        content: buzzContent.trim(),
        image_url: uploadedImageUrl,
        repost_of: null 
      }).select('*').single();

      if (error) throw new Error(error.message);
      
      if (insertedPost) {
        const newPost = { ...insertedPost, author: userProfile, likes: [], commentCount: 0, hasLiked: false };
        setBuzzPosts([newPost, ...buzzPosts]);
        setBuzzContent('');
        setBuzzImage(null);
        setBuzzPreview(null);
        setShowPostModal(false);
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setPostingBuzz(false);
    }
  }

  async function toggleLike(postId: string, currentlyLiked: boolean) {
    // Optimistic UI Update
    setBuzzPosts(prev => prev.map(p => {
      if (p.id === postId) {
        return {
          ...p,
          hasLiked: !currentlyLiked,
          likes: currentlyLiked 
            ? p.likes.filter((l:any) => l.user_id !== userProfile.id)
            : [...p.likes, { user_id: userProfile.id, post_id: postId }]
        };
      }
      return p;
    }));

    const supabase = createBrowserSupabase();
    if (currentlyLiked) {
      await supabase.from('buzz_likes').delete().match({ post_id: postId, user_id: userProfile.id });
    } else {
      await supabase.from('buzz_likes').insert({ post_id: postId, user_id: userProfile.id });
    }
  }

  async function handleRepost(postId: string) {
    const supabase = createBrowserSupabase();
    const { data, error } = await supabase.from('buzz_posts').insert({
      user_id: userProfile.id,
      content: 'Reposted this',
      repost_of: postId
    }).select('*').single();

    if (!error && data) {
      alert("Reposted to your profile!");
    }
  }

  async function openComments(postId: string) {
    setActivePostId(postId);
    setLoadingComments(true);
    const supabase = createBrowserSupabase();
    
    const { data } = await supabase
      .from('buzz_comments')
      .select('*, users(name, avatar_url, seller_profiles(business_name, logo_url))')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
      
    setComments(data || []);
    setLoadingComments(false);
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim() || !activePostId) return;

    const supabase = createBrowserSupabase();
    const newComment = {
      post_id: activePostId,
      user_id: userProfile.id,
      content: commentText.trim()
    };

    const { data, error } = await supabase
      .from('buzz_comments')
      .insert(newComment)
      .select('*, users(name, avatar_url, seller_profiles(business_name, logo_url))')
      .single();

    if (!error && data) {
      setComments([...comments, data]);
      setCommentText('');
      // Update count on feed
      setBuzzPosts(prev => prev.map(p => p.id === activePostId ? { ...p, commentCount: p.commentCount + 1 } : p));
    }
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="pt-6 pb-4 px-4 max-w-xl mx-auto flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-foreground flex items-center gap-2 mb-1">
            <Flame className="h-5 w-5 text-orange-500" /> Local Buzz
          </h1>
          <p className="text-xs text-muted-foreground">See what's happening in your community.</p>
        </div>
      </div>

      <div className="px-4 max-w-xl mx-auto pb-10 space-y-4">
        {buzzPosts.map(post => {
          const authorProfile = Array.isArray(post.author?.seller_profiles) ? post.author.seller_profiles[0] : post.author?.seller_profiles;
          const displayName = authorProfile?.business_name || post.author?.name || 'User';
          const displayAvatar = authorProfile?.logo_url || post.author?.avatar_url;

          return (
            <div key={post.id} className="bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-primary/20 transition-all">
              {/* Header */}
              <div className="flex items-center justify-between mb-3">
                <Link href={`/buzz/profile/${post.user_id}`} className="flex items-center gap-3 hover:opacity-80">
                  <div className="relative h-10 w-10 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                    {displayAvatar ? <Image src={displayAvatar} alt="User" fill className="object-cover" /> : <span className="font-bold text-muted-foreground">{displayName?.charAt(0)}</span>}
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground text-sm flex items-center gap-1">
                      {displayName} {post.author?.verification_level === 'verified' && <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
                    </h3>
                    <p className="text-[10px] font-medium text-muted-foreground">{formatDate(post.created_at)}</p>
                  </div>
                </Link>
              </div>
              
              {/* Content */}
              <p className="text-[15px] text-foreground whitespace-pre-wrap mb-3 leading-relaxed">{post.content}</p>
              {post.image_url && <div className="relative w-full aspect-video rounded-xl overflow-hidden mb-3 border border-border"><Image src={post.image_url} alt="Buzz" fill className="object-cover" /></div>}
              
              {/* Actions Bar */}
              <div className="flex items-center justify-between border-t border-border pt-3 mt-1">
                <button 
                  onClick={() => toggleLike(post.id, post.hasLiked)}
                  className={cn("flex items-center gap-1.5 text-[13px] font-bold transition-colors", post.hasLiked ? "text-red-500" : "text-muted-foreground hover:text-foreground")}
                >
                  <Heart className={cn("h-5 w-5", post.hasLiked && "fill-red-500")} /> 
                  {post.likes.length > 0 ? post.likes.length : ''}
                </button>

                <button 
                  onClick={() => openComments(post.id)}
                  className="flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground hover:text-foreground transition-colors"
                >
                  <MessageSquare className="h-5 w-5" /> 
                  {post.commentCount > 0 ? post.commentCount : ''}
                </button>

                <button 
                  onClick={() => handleRepost(post.id)}
                  className="flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground hover:text-green-500 transition-colors"
                >
                  <Repeat2 className="h-5 w-5" />
                </button>

                <button className="flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground hover:text-blue-500 transition-colors">
                  <Share2 className="h-5 w-5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* FLOATING POST BUTTON */}
      <button 
        onClick={() => setShowPostModal(true)}
        className="fixed bottom-28 right-5 w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-2xl flex items-center justify-center hover:scale-105 transition-transform z-40 border-4 border-background"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* CREATE POST MODAL */}
      {showPostModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-card border border-border rounded-3xl p-5 shadow-2xl relative">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-black">Create Buzz</h2>
              <button onClick={() => setShowPostModal(false)} className="p-1.5 rounded-full bg-secondary hover:bg-secondary/80"><X className="h-5 w-5" /></button>
            </div>
            
            <form onSubmit={handlePostBuzz} className="flex flex-col gap-3">
              <textarea 
                value={buzzContent} 
                onChange={(e) => setBuzzContent(e.target.value)} 
                placeholder="What's happening?" 
                className="w-full bg-background border border-border rounded-xl p-3 resize-none outline-none text-foreground placeholder:text-muted-foreground min-h-[120px] text-sm" 
                autoFocus
              />
              
              {buzzPreview && (
                <div className="relative w-full h-32 rounded-xl overflow-hidden border border-border">
                  <Image src={buzzPreview} alt="Preview" fill className="object-cover" />
                  <button type="button" onClick={() => { setBuzzImage(null); setBuzzPreview(null); }} className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full"><X className="h-4 w-4" /></button>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <label className="cursor-pointer flex items-center gap-2 text-sm font-bold text-primary bg-primary/10 px-4 py-2 rounded-xl hover:bg-primary/20 transition-colors">
                  <ImageIcon className="h-4 w-4" /> Add Image
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setBuzzImage(f); setBuzzPreview(URL.createObjectURL(f)); } }} />
                </label>
                
                <button type="submit" disabled={postingBuzz || (!buzzContent.trim() && !buzzImage)} className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50">
                  {postingBuzz ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COMMENTS BOTTOM SHEET */}
      {activePostId && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:p-4" onClick={() => setActivePostId(null)}>
          <div 
            className="w-full sm:max-w-md h-[75vh] bg-background sm:rounded-3xl rounded-t-3xl flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 p-4 border-b border-border flex justify-between items-center bg-card sm:rounded-t-3xl">
              <h3 className="font-bold text-lg">Comments</h3>
              <button onClick={() => setActivePostId(null)} className="p-2 rounded-full bg-secondary"><X className="h-5 w-5" /></button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {loadingComments ? (
                <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
              ) : comments.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No comments yet. Be the first!</p>
                </div>
              ) : (
                comments.map((c) => {
                  const cProfile = Array.isArray(c.users?.seller_profiles) ? c.users.seller_profiles[0] : c.users?.seller_profiles;
                  const cName = cProfile?.business_name || c.users?.name || 'User';
                  const cAvatar = cProfile?.logo_url || c.users?.avatar_url;
                  
                  return (
                    <div key={c.id} className="flex gap-3">
                      <div className="relative h-8 w-8 shrink-0 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                        {cAvatar ? <Image src={cAvatar} alt="User" fill className="object-cover" /> : <span className="text-xs font-bold">{cName.charAt(0)}</span>}
                      </div>
                      <div className="flex-1">
                        <div className="bg-secondary/50 rounded-2xl rounded-tl-sm px-3 py-2">
                          <p className="font-bold text-[13px] text-foreground mb-0.5">{cName}</p>
                          <p className="text-sm text-foreground">{c.content}</p>
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-1 ml-1">{formatDate(c.created_at)}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="shrink-0 p-3 border-t border-border bg-card pb-safe">
              <form onSubmit={submitComment} className="flex items-center gap-2">
                <input 
                  type="text" 
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add a comment..." 
                  className="flex-1 bg-secondary border border-border rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50"
                />
                <button type="submit" disabled={!commentText.trim()} className="p-2.5 rounded-full bg-primary text-primary-foreground disabled:opacity-50">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}