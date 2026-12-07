'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, Loader2, Heart, Image as ImageIcon, 
  Send, MessageSquare, Store, CheckCircle2, X 
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function BuzzFeedPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  
  // Post creation state
  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    async function loadBuzz() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      if (user) {
        const { data: userData } = await supabase.from('users').select('name, role, verification_level, seller_profiles(business_name, logo_url)').eq('id', user.id).single();
        setProfile(userData);
      }

      // Fetch Posts
      const { data } = await supabase
        .from('buzz_posts')
        .select(`
          *,
          users(name, role, verification_level, seller_profiles(business_name, logo_url)),
          buzz_likes(user_id)
        `)
        .order('created_at', { ascending: false });

      setPosts(data || []);
      setLoading(false);

      // Subscribe to Realtime
      const channel = supabase.channel('buzz_feed')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'buzz_posts' }, async (payload) => {
          // Fetch the full post with user data
          const { data: newPost } = await supabase
            .from('buzz_posts')
            .select(`*, users(name, role, verification_level, seller_profiles(business_name, logo_url)), buzz_likes(user_id)`)
            .eq('id', payload.new.id)
            .single();
          if (newPost) setPosts(prev => [newPost, ...prev]);
        })
        .subscribe();

      return () => { supabase.removeChannel(channel); };
    }
    loadBuzz();
  }, []);

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if ((!content.trim() && !imageFile) || !currentUser) return;

    setPosting(true);
    const supabase = createBrowserSupabase();
    let uploadedImageUrl = null;

    try {
      // 1. Upload image to Cloudinary if exists
      if (imageFile) {
        const formData = new FormData();
        formData.append('file', imageFile);
        formData.append('upload_preset', 'primemart_preset');
        const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
        const data = await res.json();
        uploadedImageUrl = data.secure_url;
      }

      // 2. Insert into database
      await supabase.from('buzz_posts').insert({
        user_id: currentUser.id,
        content: content.trim(),
        image_url: uploadedImageUrl
      });

      // Reset form
      setContent('');
      setImageFile(null);
      setImagePreview(null);
    } catch (err) {
      alert("Failed to post.");
    } finally {
      setPosting(false);
    }
  }

  async function toggleLike(postId: string, isLiked: boolean) {
    if (!currentUser) { router.push('/login'); return; }
    const supabase = createBrowserSupabase();

    if (isLiked) {
      await supabase.from('buzz_likes').delete().eq('post_id', postId).eq('user_id', currentUser.id);
      await supabase.rpc('decrement_buzz_like', { post_id: postId }); // Optional RPC, or just update count manually
    } else {
      await supabase.from('buzz_likes').insert({ post_id: postId, user_id: currentUser.id });
    }

    // Optimistic UI update
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const newLikes = isLiked 
          ? p.buzz_likes.filter((l: any) => l.user_id !== currentUser.id)
          : [...p.buzz_likes, { user_id: currentUser.id }];
        return { ...p, buzz_likes: newLikes };
      }
      return p;
    }));
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </button>
          <h1 className="text-xl font-bold text-foreground">Local Buzz</h1>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-4 mt-6">
        
        {/* CREATE POST FORM */}
        {currentUser && (
          <div className="bg-card border border-border rounded-3xl p-4 shadow-sm mb-8">
            <div className="flex items-start gap-3">
              <div className="relative h-10 w-10 shrink-0 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                {profile?.seller_profiles?.logo_url ? (
                  <Image src={profile.seller_profiles.logo_url} alt="Me" fill className="object-cover" />
                ) : (
                  <span className="font-bold text-muted-foreground">{profile?.name?.charAt(0) || 'U'}</span>
                )}
              </div>
              <form onSubmit={handleCreatePost} className="flex-1">
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="What's happening in your business? Share an update..."
                  className="w-full bg-transparent resize-none outline-none text-foreground placeholder:text-muted-foreground min-h-[80px] text-sm py-2"
                />
                
                {imagePreview && (
                  <div className="relative w-full h-48 rounded-xl overflow-hidden mb-3 border border-border">
                    <Image src={imagePreview} alt="Preview" fill className="object-cover" />
                    <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); }} className="absolute top-2 right-2 bg-black/50 text-white p-1.5 rounded-full backdrop-blur-md">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <label className="cursor-pointer p-2 rounded-full hover:bg-secondary text-primary transition-colors">
                    <ImageIcon className="h-5 w-5" />
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) { setImageFile(file); setImagePreview(URL.createObjectURL(file)); }
                    }} />
                  </label>
                  <button type="submit" disabled={posting || (!content.trim() && !imageFile)} className="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">
                    {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Post
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* FEED */}
        <div className="space-y-4">
          {posts.map((post) => {
            const postProfile = Array.isArray(post.users?.seller_profiles) ? post.users.seller_profiles[0] : post.users?.seller_profiles;
            const authorName = postProfile?.business_name || post.users?.name || 'User';
            const isVerified = post.users?.verification_level === 'verified';
            const isLiked = post.buzz_likes?.some((l: any) => l.user_id === currentUser?.id);

            return (
              <div key={post.id} className="bg-card border border-border rounded-3xl p-5 shadow-sm">
                {/* Header */}
                <div className="flex items-center gap-3 mb-3">
                  <div className="relative h-10 w-10 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                    {postProfile?.logo_url ? (
                      <Image src={postProfile.logo_url} alt={authorName} fill className="object-cover" />
                    ) : (
                      <span className="font-bold text-muted-foreground">{authorName.charAt(0)}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground text-sm flex items-center gap-1">
                      {authorName} {isVerified && <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
                    </h3>
                    <p className="text-[10px] text-muted-foreground">{formatDate(post.created_at)}</p>
                  </div>
                </div>

                {/* Content */}
                <p className="text-sm text-foreground whitespace-pre-wrap mb-3">{post.content}</p>
                
                {/* Image */}
                {post.image_url && (
                  <div className="relative w-full aspect-video rounded-2xl overflow-hidden mb-4 border border-border bg-secondary">
                    <Image src={post.image_url} alt="Buzz attachment" fill className="object-cover" />
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-4 border-t border-border pt-3">
                  <button 
                    onClick={() => toggleLike(post.id, isLiked)}
                    className={cn("flex items-center gap-1.5 text-xs font-bold transition-colors", isLiked ? "text-red-500" : "text-muted-foreground hover:text-foreground")}
                  >
                    <Heart className={cn("h-4 w-4", isLiked && "fill-red-500")} />
                    {post.buzz_likes?.length || 0} Likes
                  </button>
                </div>
              </div>
            );
          })}

          {posts.length === 0 && (
            <div className="text-center py-20 text-muted-foreground">
              <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p>No buzz yet. Be the first to post!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}