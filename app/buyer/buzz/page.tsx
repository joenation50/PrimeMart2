'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, Flame, Trash2, MessageSquare, Send, Image as ImageIcon, X, Settings, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';

export default function BuyerBuzzPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Post Composer State
  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  // Edit Profile State
  const [showEditModal, setShowEditModal] = useState(false);
  const [newBio, setNewBio] = useState('');
  const [newAvatar, setNewAvatar] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace('/login'); return; }

    // Fetch Profile
    const { data: userData } = await supabase.from('users').select('*').eq('id', user.id).single();
    setProfile(userData);
    setNewBio(userData?.bio || '');

    // Fetch Posts
    const { data: postData } = await supabase
      .from('buzz_posts')
      .select(`*, buzz_comments(count)`)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    setPosts(postData || []);
    setLoading(false);
  }

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if ((!content.trim() && !imageFile) || !profile) return;

    setPosting(true);
    const supabase = createBrowserSupabase();
    
    let uploadedImageUrl = null;
    if (imageFile) {
      const formData = new FormData();
      formData.append('file', imageFile);
      formData.append('upload_preset', 'primemart_preset');
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
      const data = await res.json();
      if (data.secure_url) uploadedImageUrl = data.secure_url;
    }

    const { data: newPost, error } = await supabase.from('buzz_posts').insert({
      user_id: profile.id,
      content: content.trim(),
      image_url: uploadedImageUrl
    }).select(`*, buzz_comments(count)`).single();

    if (error) alert("Failed to post: " + error.message);
    else if (newPost) {
      setPosts([newPost, ...posts]);
      setContent('');
      setImageFile(null);
      setImagePreview(null);
    }
    setPosting(false);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    setSavingProfile(true);
    const supabase = createBrowserSupabase();
    
    let uploadedAvatarUrl = profile.avatar_url;
    if (newAvatar) {
      const formData = new FormData();
      formData.append('file', newAvatar);
      formData.append('upload_preset', 'primemart_preset');
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
      const data = await res.json();
      if (data.secure_url) uploadedAvatarUrl = data.secure_url;
    }

    const { error } = await supabase.from('users').update({
      bio: newBio,
      avatar_url: uploadedAvatarUrl
    }).eq('id', profile.id);

    if (error) alert("Failed to update profile: " + error.message);
    else {
      setProfile({ ...profile, bio: newBio, avatar_url: uploadedAvatarUrl });
      setShowEditModal(false);
    }
    setSavingProfile(false);
  }

  async function handleDelete(postId: string) {
    if (!confirm('Delete this post?')) return;
    setDeletingId(postId);
    const supabase = createBrowserSupabase();
    await supabase.from('buzz_posts').delete().eq('id', postId);
    setPosts(prev => prev.filter(p => p.id !== postId));
    setDeletingId(null);
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <Link href="/buyer" className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">My Buzz Profile</h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-6">
        
        {/* PROFILE CARD */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm text-center relative overflow-hidden mb-6">
          <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-r from-orange-500/20 to-primary/20" />
          
          <div className="relative z-10 flex flex-col items-center">
            <div className="relative h-24 w-24 rounded-full bg-secondary flex items-center justify-center overflow-hidden border-4 border-background mb-4 shadow-lg group">
              {profile.avatar_url ? <Image src={profile.avatar_url} alt="Avatar" fill className="object-cover" /> : <span className="font-bold text-3xl text-muted-foreground">{profile.name?.charAt(0)}</span>}
              <button onClick={() => setShowEditModal(true)} className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center text-white"><Settings className="h-6 w-6" /></button>
            </div>

            <h2 className="text-2xl font-black text-foreground flex items-center justify-center gap-2">
              {profile.name}
              {profile.verification_level === 'verified' && <CheckCircle2 className="h-5 w-5 text-primary" />}
            </h2>
            
            <p className="mt-3 text-sm text-foreground bg-secondary/50 p-4 rounded-xl w-full text-left relative">
              {profile.bio || 'No bio set yet. Tap Edit Profile to tell people about yourself!'}
            </p>

            <button onClick={() => setShowEditModal(true)} className="mt-4 flex items-center gap-2 text-sm font-bold text-primary bg-primary/10 px-4 py-2 rounded-full hover:bg-primary/20 transition-colors">
              <Settings className="h-4 w-4" /> Edit Profile
            </button>
          </div>
        </div>

        {/* POST COMPOSER */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm mb-8">
          <form onSubmit={handlePost} className="flex flex-col gap-3">
            <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Post an update, ask a question, or share a thought..." className="w-full bg-transparent resize-none outline-none text-foreground placeholder:text-muted-foreground min-h-[60px] text-sm" />
            {imagePreview && <div className="relative w-full h-32 rounded-xl overflow-hidden border border-border"><Image src={imagePreview} alt="Preview" fill className="object-cover" /><button type="button" onClick={() => { setImageFile(null); setImagePreview(null); }} className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full"><X className="h-4 w-4" /></button></div>}
            <div className="flex items-center justify-between border-t border-border pt-3">
              <label className="cursor-pointer p-2 rounded-full hover:bg-secondary text-primary"><ImageIcon className="h-5 w-5" /><input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setImageFile(f); setImagePreview(URL.createObjectURL(f)); } }} /></label>
              <button type="submit" disabled={posting || (!content.trim() && !imageFile)} className="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">{posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Post</button>
            </div>
          </form>
        </div>

        {/* MY POSTS */}
        <div className="space-y-4">
          <h3 className="font-bold text-lg mb-2 flex items-center gap-2"><Flame className="h-5 w-5 text-orange-500" /> My Posts</h3>
          
          {posts.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm border border-dashed border-border rounded-xl">You haven't posted anything yet.</div>
          ) : (
            posts.map(post => (
              <div key={post.id} className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                <p className="text-[10px] text-muted-foreground mb-2">{formatDate(post.created_at)}</p>
                <p className="text-sm text-foreground whitespace-pre-wrap mb-3">{post.content}</p>
                {post.image_url && <div className="relative w-full aspect-video rounded-xl overflow-hidden mb-3 border border-border"><Image src={post.image_url} alt="Buzz" fill className="object-cover" /></div>}
                
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground"><MessageSquare className="h-4 w-4" /> {post.buzz_comments?.[0]?.count || 0} Comments</span>
                  <button onClick={() => handleDelete(post.id)} disabled={deletingId === post.id} className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-md transition-colors"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* EDIT PROFILE MODAL */}
      {showEditModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-card border border-border rounded-3xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Edit Buzz Profile</h2>
              <button onClick={() => setShowEditModal(false)} className="p-1 rounded-full hover:bg-secondary"><X className="h-5 w-5" /></button>
            </div>
            
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="text-sm font-bold block mb-2">Profile Picture</label>
                <div className="flex items-center gap-4">
                  <div className="relative h-16 w-16 rounded-full bg-secondary overflow-hidden border border-border">
                    {(newAvatar ? URL.createObjectURL(newAvatar) : profile.avatar_url) ? <Image src={newAvatar ? URL.createObjectURL(newAvatar) : profile.avatar_url} alt="Avatar" fill className="object-cover" /> : <UserIcon />}
                  </div>
                  <label className="cursor-pointer rounded-xl bg-secondary px-4 py-2 text-sm font-medium hover:bg-secondary/80">
                    Upload New
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { if (e.target.files?.[0]) setNewAvatar(e.target.files[0]); }} />
                  </label>
                </div>
              </div>
              
              <div>
                <label className="text-sm font-bold block mb-2">Bio</label>
                <textarea value={newBio} onChange={(e) => setNewBio(e.target.value)} placeholder="Tell the community about yourself..." className="w-full bg-background border border-border rounded-xl p-3 text-sm outline-none focus:border-primary resize-none h-24" />
              </div>

              <button type="submit" disabled={savingProfile} className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold flex justify-center items-center gap-2">
                {savingProfile ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Save Profile'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function UserIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
}