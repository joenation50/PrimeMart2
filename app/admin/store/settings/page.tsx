'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { Store, Loader2, CheckCircle2, UploadCloud, AlertCircle, Palette } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const FALLBACK_CATEGORIES = [
  'Fashion', 'Electronics', 'Gadgets', 'Home', 'Services', 
  'Gigs', 'Vehicles', 'Transport', 'Food', 'Beauty', 'Health', 'Tutorials', 'Others'
];

const PRESET_COLORS = [
  { name: 'Prime Green', hex: '#22c55e' },
  { name: 'Ocean Blue', hex: '#3b82f6' },
  { name: 'Royal Purple', hex: '#a855f7' },
  { name: 'Sunset Orange', hex: '#f97316' },
  { name: 'Rose Red', hex: '#ef4444' },
  { name: 'Midnight Black', hex: '#18181b' },
];

export default function AdminStoreSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [dbCategories, setDbCategories] = useState<string[]>(FALLBACK_CATEGORIES);

  const [profile, setProfile] = useState({
    real_name: 'PrimeMart Official',
    business_name: 'PrimeMart Official',
    bio: '',
    based_city: '',
    based_country: 'NG',
    logo_url: '',
    categories: [] as string[],
    theme_color: '#22c55e'
  });

  useEffect(() => {
    async function loadData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: cats } = await supabase.from('categories').select('name').eq('active', true);
      if (cats && cats.length > 0) {
        setDbCategories(cats.map(c => c.name));
      }

      const { data: seller } = await supabase.from('seller_profiles').select('*').eq('user_id', user.id).maybeSingle();
      const { data: userData } = await supabase.from('users').select('name').eq('id', user.id).maybeSingle();
      
      if (seller) {
        setProfile({
          real_name: seller.real_name || userData?.name || 'PrimeMart Official',
          business_name: seller.business_name || 'PrimeMart Official',
          bio: seller.bio || '',
          based_city: seller.based_city || 'Lagos',
          based_country: seller.based_country || 'NG',
          logo_url: seller.logo_url || '',
          categories: seller.categories || [],
          theme_color: seller.theme_color || '#22c55e'
        });
      }
      setLoading(false);
    }
    loadData();
  }, []);

  function toggleCategory(catName: string) {
    setProfile(prev => {
      const isSelected = prev.categories.includes(catName);
      if (isSelected) return { ...prev, categories: prev.categories.filter(c => c !== catName) };
      if (prev.categories.length >= 5) return prev; 
      return { ...prev, categories: [...prev.categories, catName] };
    });
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setErrorMsg('');
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'primemart_preset');

    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, {
        method: 'POST',
        body: formData,
      });
      
      const data = await res.json();
      if (data.secure_url) {
        setProfile(prev => ({ ...prev, logo_url: data.secure_url }));
      } else {
        setErrorMsg('Cloudinary Error: ' + (data.error?.message || 'Upload failed'));
      }
    } catch (err) {
      setErrorMsg('Image upload failed. Check your connection.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    
    setSaving(true);
    setSuccess(false);
    setErrorMsg('');
    
    try {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        setErrorMsg("You must be logged in.");
        return;
      }

      const { error } = await supabase.from('seller_profiles').upsert({
        user_id: user.id,
        real_name: profile.real_name,
        business_name: profile.business_name,
        bio: profile.bio,
        based_city: profile.based_city,
        based_country: profile.based_country,
        logo_url: profile.logo_url,
        categories: profile.categories,
        theme_color: profile.theme_color
      }, { onConflict: 'user_id' });

      if (error) throw new Error(error.message);

      setSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-primary/10 rounded-xl"><Store className="h-6 w-6 text-primary" /></div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Store Settings</h1>
          <p className="text-sm text-muted-foreground">This is how your official store appears to buyers.</p>
        </div>
      </div>

      {success && (
        <div className="mb-6 flex items-center gap-2 rounded-xl bg-green-500/10 p-4 text-green-500">
          <CheckCircle2 className="h-5 w-5" /> Store profile saved successfully!
        </div>
      )}
      {errorMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-xl bg-red-500/10 p-4 text-red-500">
          <AlertCircle className="h-5 w-5" /> {errorMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="glass-card rounded-2xl p-6 md:p-8 space-y-6">
        
        <div className="flex items-center gap-6">
          <div 
            className="relative h-24 w-24 overflow-hidden rounded-full bg-secondary flex items-center justify-center border-2"
            style={{ borderColor: `${profile.theme_color}50` }}
          >
            {profile.logo_url ? (
              <Image src={profile.logo_url} alt="Logo" fill className="object-cover" />
            ) : (
              <Store className="h-8 w-8 text-muted-foreground" />
            )}
          </div>
          <div>
            <label className="cursor-pointer rounded-xl bg-secondary px-4 py-2 text-sm font-medium hover:bg-secondary/80 flex items-center gap-2">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
              {uploading ? 'Uploading...' : 'Upload Logo'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
            </label>
            <p className="text-xs text-muted-foreground mt-2">JPG, PNG max 5MB.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">Business Name</label>
            <input type="text" required value={profile.business_name} onChange={e => setProfile({...profile, business_name: e.target.value})} className="w-full rounded-xl border border-border bg-background/50 px-4 py-3 text-sm outline-none focus:border-primary" />
          </div>
          <div>
            <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">Location</label>
            <input type="text" required value={profile.based_city} onChange={e => setProfile({...profile, based_city: e.target.value})} className="w-full rounded-xl border border-border bg-background/50 px-4 py-3 text-sm outline-none focus:border-primary" placeholder="e.g. Lagos" />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">Bio / Description</label>
          <textarea rows={4} value={profile.bio} onChange={e => setProfile({...profile, bio: e.target.value})} className="w-full rounded-xl border border-border bg-background/50 px-4 py-3 text-sm outline-none focus:border-primary resize-none" placeholder="Tell buyers about your official store..." />
        </div>

        <div className="border-t border-border pt-6">
          <label className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground">
            <Palette className="h-4 w-4 text-primary" /> Store Theme Color
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {PRESET_COLORS.map(c => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setProfile({...profile, theme_color: c.hex})}
                className={cn(
                  "flex flex-col items-center justify-center p-2 rounded-xl border transition-all",
                  profile.theme_color === c.hex ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border hover:border-primary/50"
                )}
              >
                <div className="h-6 w-6 rounded-full mb-1 shadow-sm" style={{ backgroundColor: c.hex }} />
                <span className="text-[9px] font-bold text-muted-foreground">{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">Categories (Max 5)</label>
          <div className="flex flex-wrap gap-2">
            {dbCategories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors border",
                  profile.categories.includes(cat) ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-secondary"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <button type="submit" disabled={saving || uploading} className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Store Settings'}
        </button>
      </form>
    </div>
  );
}