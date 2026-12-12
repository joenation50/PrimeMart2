'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { 
  Loader2, ArrowLeft, Plus, X, UploadCloud, ExternalLink, 
  Trash2, FolderGit2, PlayCircle, Video 
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function PortfolioManagerPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectUrl, setProjectUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [tags, setTags] = useState('');
  
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setUser(user);

      const { data } = await supabase.from('portfolio_items').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
      setPortfolio(data || []);
      setLoading(false);
    }
    loadData();
  }, [router]);

  async function handleAddPortfolio(e: React.FormEvent) {
    e.preventDefault();
    if (!image) return setErrorMsg('Please upload a cover image.');
    
    setSaving(true); setErrorMsg('');
    const supabase = createBrowserSupabase();

    try {
      const formData = new FormData();
      formData.append('file', image);
      formData.append('upload_preset', 'primemart_preset');
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
      const cloudData = await res.json();
      if (!cloudData.secure_url) throw new Error('Image upload failed.');

      const parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);

      const { data, error } = await supabase.from('portfolio_items').insert({
        user_id: user.id,
        title,
        description,
        project_url: projectUrl,
        video_url: videoUrl,
        image_url: cloudData.secure_url,
        tags: parsedTags
      }).select().single();

      if (error) throw new Error(error.message);

      setPortfolio([data, ...portfolio]);
      setShowModal(false);
      setTitle(''); setDescription(''); setProjectUrl(''); setVideoUrl(''); setTags('');
      setImage(null); setImagePreview(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Something went wrong.');
    } finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm('Are you sure you want to delete this portfolio item?')) return;
    const supabase = createBrowserSupabase();
    await supabase.from('portfolio_items').delete().eq('id', id);
    setPortfolio(prev => prev.filter(item => item.id !== id));
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <Link href="/seller" className="p-2 rounded-full hover:bg-secondary transition-colors"><ArrowLeft className="h-5 w-5 text-foreground" /></Link>
          <div><h1 className="text-xl font-bold text-foreground">Portfolio Manager</h1><p className="text-xs text-muted-foreground">Showcase your best past work</p></div>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:scale-105 transition-all"><Plus className="h-4 w-4" /> Add Work</button>
      </header>

      <div className="max-w-5xl mx-auto px-4 mt-8">
        {portfolio.length === 0 ? (
          <div className="text-center py-20 bg-card border border-border rounded-3xl">
            <FolderGit2 className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">No portfolio items yet</h2>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-6">Add your best past work to show clients what you are capable of building.</p>
            <button onClick={() => setShowModal(true)} className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground">Add Your First Item</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {portfolio.map((item) => (
              <div key={item.id} className="group relative bg-card border border-border rounded-3xl overflow-hidden shadow-sm hover:border-primary/40 hover:shadow-xl transition-all">
                <div className="relative aspect-video w-full bg-secondary">
                  {item.image_url && <Image src={item.image_url} alt={item.title} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />}
                  
                  {/* Video Overlay Indicator */}
                  {item.video_url && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
                      <PlayCircle className="h-12 w-12 text-white opacity-80" />
                    </div>
                  )}

                  <button onClick={() => handleDelete(item.id)} className="absolute top-3 right-3 p-2 bg-black/60 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500 z-10"><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-foreground text-lg mb-1 truncate">{item.title}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{item.description}</p>
                  <div className="flex flex-wrap gap-1 mb-4">
                    {item.tags?.map((tag: string) => <span key={tag} className="px-2 py-0.5 bg-secondary rounded text-[10px] font-bold text-muted-foreground">{tag}</span>)}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {item.project_url && (
                      <a href={item.project_url} target="_blank" rel="noreferrer" className="flex-1 flex items-center justify-center gap-1.5 bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold py-2 rounded-xl transition-colors"><ExternalLink className="h-3.5 w-3.5" /> Live</a>
                    )}
                    {item.video_url && (
                      <a href={item.video_url} target="_blank" rel="noreferrer" className="flex-1 flex items-center justify-center gap-1.5 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-bold py-2 rounded-xl transition-colors"><Video className="h-3.5 w-3.5" /> Watch</a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ADD PORTFOLIO MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-card border border-border rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-black">Add New Work</h2><button onClick={() => setShowModal(false)} className="p-2 bg-secondary rounded-full hover:bg-secondary/80"><X className="h-5 w-5" /></button></div>

            {errorMsg && <div className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-500 border border-red-500/20">{errorMsg}</div>}

            <form onSubmit={handleAddPortfolio} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">Cover Image</label>
                <div className="relative border-2 border-dashed border-border rounded-xl overflow-hidden hover:bg-secondary/20 transition-colors">
                  <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if(f) { setImage(f); setImagePreview(URL.createObjectURL(f)); } }} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" disabled={saving} />
                  {imagePreview ? <div className="relative aspect-video w-full"><Image src={imagePreview} alt="Preview" fill className="object-contain" /></div> : <div className="flex flex-col items-center justify-center py-8 text-muted-foreground"><UploadCloud className="h-6 w-6 mb-1" /><p className="text-xs font-medium">Upload Image</p></div>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-bold mb-1">Project Title</label><input required value={title} onChange={e => setTitle(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary" placeholder="e.g. Dashboard" disabled={saving} /></div>
                <div><label className="block text-sm font-bold mb-1">Video Demo URL</label><input type="url" value={videoUrl} onChange={e => setVideoUrl(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary" placeholder="YouTube/Loom link" disabled={saving} /></div>
              </div>

              <div><label className="block text-sm font-bold mb-1">Description</label><textarea required rows={3} value={description} onChange={e => setDescription(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary resize-none" placeholder="Briefly describe what you built..." disabled={saving} /></div>

              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-bold mb-1">Tags (Comma separated)</label><input value={tags} onChange={e => setTags(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary" placeholder="React, UI/UX" disabled={saving} /></div>
                <div><label className="block text-sm font-bold mb-1">Live URL</label><input type="url" value={projectUrl} onChange={e => setProjectUrl(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary" placeholder="https://..." disabled={saving} /></div>
              </div>

              <button type="submit" disabled={saving || !image} className="w-full rounded-xl bg-primary py-3.5 font-bold text-primary-foreground shadow-lg hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2">{saving ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Publish Portfolio Item'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}