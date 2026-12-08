'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { MarketplaceTabs } from '@/components/marketplace-tabs';
import { Flame, MessageSquare, Loader2, Plus, Send, Image as ImageIcon, X, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';

export default function BuzzPage() {
  const router = useRouter();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [buzzPosts, setBuzzPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showPostModal, setShowPostModal] = useState(false);
  const [buzzContent, setBuzzContent] = useState('');
  const [buzzImage, setBuzzImage] = useState<File | null>(null);
  const [buzzPreview, setBuzzPreview] = useState<string | null>(null);
  const [postingBuzz, setPostingBuzz] = useState(false);

  useEffect(() => {
    async function fetchBuzz() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); setLoading(false); return; }

      const { data: profile } = await supabase
        .from('users')
        .select('id, name, verification_level, avatar_url, seller_profiles(business_name, logo_url)')
        .eq('id', user.id)
        .single();
      if (profile) setUserProfile(profile);

      const { data: postsData } = await supabase
        .from('buzz_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);

      if (postsData && postsData.length > 0) {
        // Fast & Bulletproof Merge to prevent join errors
        const userIds = Array.from(new Set(postsData.map(p => p.user_id)));
        const { data: usersData } = await supabase
          .from('users')
          .select('id, name, verification_level, avatar_url, seller_profiles(business_name, logo_url)')
          .in('id', userIds);

        const merged = postsData.map(post => {
          const author = usersData?.find(u => u.id === post.user_id);
          return { ...post, author };
        });
        setBuzzPosts(merged);
      }
      setLoading(false);
    }
    fetchBuzz();
  }, [router]);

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

      if (error) {
        alert("Failed to post: " + error.message);
      } else if (insertedPost) {
        const newPost = { ...insertedPost, author: userProfile };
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

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-24">
      <MarketplaceTabs />

      <div className="pt-6 pb-4 px-4 max-w-xl mx-auto">
        <h1 className="text-2xl font-black text-foreground flex items-center gap-2 mb-1">
          <Flame className="h-5 w-5 text-orange-500" /> Local Buzz
        </h1>
        <p className="text-xs text-muted-foreground">See what's happening in your community.</p>
      </div>

      <div className="px-4 max-w-xl mx-auto pb-10">
        {buzzPosts.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Flame className="h-10 w-10 mx-auto mb-3 opacity-20" />
            <p className="text-sm">Nothing here yet. Start the buzz!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {buzzPosts.map(post => {
              const author = post.author || {};
              const authorProfile = Array.isArray(author.seller_profiles) ? author.seller_profiles[0] : author.seller_profiles;
              const displayName = authorProfile?.business_name || author.name || 'User';
              const displayAvatar = authorProfile?.logo_url || author.avatar_url;

              return (
                <div key={post.id} className="bg-card border border-border rounded-xl p-4 shadow-sm hover:border-primary/30 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <Link href={`/buzz/profile/${post.user_id}`} className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
                      <div className="relative h-9 w-9 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                        {displayAvatar ? <Image src={displayAvatar} alt="User" fill className="object-cover" /> : <span className="font-bold text-muted-foreground text-sm">{displayName?.charAt(0)}</span>}
                      </div>
                      <div>
                        <h3 className="font-bold text-foreground text-sm flex items-center gap-1">
                          {displayName} {author.verification_level === 'verified' && <CheckCircle2 className="h-3 w-3 text-primary" />}
                        </h3>
                        <p className="text-[9px] text-muted-foreground">{formatDate(post.created_at)}</p>
                      </div>
                    </Link>
                  </div>
                  
                  <p className="text-sm text-foreground whitespace-pre-wrap mb-2">{post.content}</p>
                  {post.image_url && <div className="relative w-full aspect-video rounded-lg overflow-hidden mb-2 border border-border"><Image src={post.image_url} alt="Buzz" fill className="object-cover" /></div>}
                  
                  <div className="flex items-center gap-3 border-t border-border pt-2 mt-2">
                    <Link href={`/buzz/${post.id}`} className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-primary transition-colors">
                      <MessageSquare className="h-3.5 w-3.5" /> View Post & Comments
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button 
        onClick={() => setShowPostModal(true)}
        className="fixed bottom-24 right-5 w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-transform z-50 border-4 border-background"
      >
        <Plus className="h-6 w-6" />
      </button>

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
                placeholder="Share an update, ask a question, or post a restock alert..." 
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
    </div>
  );
}