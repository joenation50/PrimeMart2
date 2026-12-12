'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { 
  Loader2, Store, UploadCloud, CheckCircle2, AlertCircle, 
  Palette, Save, ArrowLeft, Check, RefreshCw, Clock, Briefcase, 
  Languages, Award, Image as ImageIcon, DollarSign, CalendarDays
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const FALLBACK_CATEGORIES = ['Fashion', 'Electronics', 'Gadgets', 'Home', 'Services', 'Vehicles', 'Transport', 'Food', 'Beauty', 'Health', 'Tutorials', 'Others'];
const PRESET_COLORS = [{ name: 'Prime Green', hex: '#22c55e' }, { name: 'Ocean Blue', hex: '#3b82f6' }, { name: 'Royal Purple', hex: '#a855f7' }, { name: 'Sunset Orange', hex: '#f97316' }, { name: 'Rose Red', hex: '#ef4444' }, { name: 'Midnight', hex: '#18181b' }, { name: 'Golden', hex: '#eab308' }, { name: 'Teal', hex: '#14b8a6' }];
const EXP_LEVELS = ['Entry Level', 'Intermediate', 'Expert'];

export default function SellerSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [dbCategories, setDbCategories] = useState<string[]>(FALLBACK_CATEGORIES);
  const [switchReason, setSwitchReason] = useState('');
  const [isRequestingSwitch, setIsRequestingSwitch] = useState(false);

  // Extended profile state
  const [profile, setProfile] = useState({
    real_name: '',
    business_name: '',
    bio: '',
    based_city: '',
    based_country: 'NG',
    logo_url: '',
    banner_url: '',
    categories: [] as string[],
    theme_color: '#22c55e',
    account_mode: 'store',
    mode_switch_status: 'none',
    // Freelancer specific
    hourly_rate: '',
    skills: '',
    experience_level: 'Intermediate',
    languages: '',
    availability: 'Available'
  });

  useEffect(() => {
    async function loadData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) { router.replace('/login'); return; }

      const { data: cats } = await supabase.from('categories').select('name').eq('active', true);
      if (cats && cats.length > 0) setDbCategories(cats.map(c => c.name));

      const { data: seller } = await supabase.from('seller_profiles').select('*').eq('user_id', user.id).maybeSingle();
      const { data: userData } = await supabase.from('users').select('name, account_mode, mode_switch_status').eq('id', user.id).maybeSingle();
      
      setProfile({
        real_name: seller?.real_name || userData?.name || '',
        business_name: seller?.business_name || '',
        bio: seller?.bio || '',
        based_city: seller?.based_city || '',
        based_country: seller?.based_country || 'NG',
        logo_url: seller?.logo_url || '',
        banner_url: seller?.banner_url || '',
        categories: seller?.categories || [],
        theme_color: seller?.theme_color || '#22c55e',
        account_mode: userData?.account_mode || 'store',
        mode_switch_status: userData?.mode_switch_status || 'none',
        hourly_rate: seller?.hourly_rate?.toString() || '',
        skills: seller?.skills?.join(', ') || '',
        experience_level: seller?.experience_level || 'Intermediate',
        languages: seller?.languages?.join(', ') || '',
        availability: seller?.availability || 'Available'
      });
      setLoading(false);
    }
    loadData();
  }, [router]);

  function toggleCategory(catName: string) {
    setProfile(prev => {
      const isSelected = prev.categories.includes(catName);
      if (isSelected) return { ...prev, categories: prev.categories.filter(c => c !== catName) };
      if (prev.categories.length >= 5) return prev; 
      return { ...prev, categories: [...prev.categories, catName] };
    });
  }

  async function uploadImage(file: File, type: 'logo' | 'banner') {
    if (type === 'logo') setUploadingLogo(true);
    else setUploadingBanner(true);
    setErrorMsg('');
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'primemart_preset');

    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
      const data = await res.json();
      if (data.secure_url) {
        setProfile(prev => ({ ...prev, [type === 'logo' ? 'logo_url' : 'banner_url']: data.secure_url }));
      } else {
        setErrorMsg('Cloudinary Error: ' + (data.error?.message || 'Upload failed'));
      }
    } catch (err) {
      setErrorMsg('Image upload failed. Check your connection.');
    } finally {
      if (type === 'logo') setUploadingLogo(false);
      else setUploadingBanner(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true); setSuccess(false); setErrorMsg('');
    
    try {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setErrorMsg("You must be logged in."); return; }

      const payload: any = {
        user_id: user.id,
        real_name: profile.real_name || user.email?.split('@')[0] || 'Seller',
        business_name: profile.business_name,
        bio: profile.bio,
        based_city: profile.based_city,
        based_country: profile.based_country,
        logo_url: profile.logo_url,
        banner_url: profile.banner_url,
      };

      if (profile.account_mode === 'freelancer') {
        payload.hourly_rate = profile.hourly_rate ? Number(profile.hourly_rate) : null;
        payload.skills = profile.skills.split(',').map(s => s.trim()).filter(Boolean);
        payload.experience_level = profile.experience_level;
        payload.languages = profile.languages.split(',').map(l => l.trim()).filter(Boolean);
        payload.availability = profile.availability;
      } else {
        payload.categories = profile.categories;
        payload.theme_color = profile.theme_color;
      }

      const { error } = await supabase.from('seller_profiles').upsert(payload, { onConflict: 'user_id' });

      if (error) throw new Error(error.message);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestSwitch() {
    if (!switchReason.trim()) return alert("Please enter a reason.");
    setIsRequestingSwitch(true);
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('users').update({ mode_switch_status: 'pending', mode_switch_reason: switchReason }).eq('id', user.id);
    setProfile(prev => ({ ...prev, mode_switch_status: 'pending' }));
    setIsRequestingSwitch(false); setSwitchReason('');
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const isFreelancer = profile.account_mode === 'freelancer';

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <Link href="/seller" className="p-2 rounded-full hover:bg-secondary transition-colors"><ArrowLeft className="h-5 w-5 text-foreground" /></Link>
          <div>
            <h1 className="text-xl font-bold text-foreground">{isFreelancer ? 'Freelancer Settings' : 'Store Settings'}</h1>
            <p className="text-xs text-muted-foreground">Customize your public profile</p>
          </div>
        </div>
        <button onClick={handleSave} disabled={saving || uploadingLogo || uploadingBanner} className="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
        </button>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-8 space-y-6">
        {success && <div className="flex items-center gap-2 rounded-xl bg-green-500/10 p-4 text-green-500 border border-green-500/20"><CheckCircle2 className="h-5 w-5" /> Profile saved successfully!</div>}
        {errorMsg && <div className="flex items-center gap-2 rounded-xl bg-red-500/10 p-4 text-red-500 border border-red-500/20"><AlertCircle className="h-5 w-5" /> {errorMsg}</div>}

        <form onSubmit={handleSave} className="glass-card rounded-3xl p-6 md:p-8 space-y-8 border border-border shadow-sm">
          
          {/* BANNER & LOGO UPLOAD */}
          <div className="space-y-4">
            <div className="relative w-full h-32 rounded-2xl bg-secondary overflow-hidden border border-border group">
              {profile.banner_url ? <Image src={profile.banner_url} alt="Banner" fill className="object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground"><ImageIcon className="h-6 w-6 mb-1 opacity-50" /><span className="text-xs font-bold">Upload Profile Banner</span></div>}
              <label className="absolute inset-0 cursor-pointer flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                {uploadingBanner ? <Loader2 className="h-6 w-6 animate-spin text-white" /> : <UploadCloud className="h-6 w-6 text-white" />}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if(f) uploadImage(f, 'banner'); }} disabled={uploadingBanner} />
              </label>
            </div>

            <div className="flex items-center gap-6 -mt-12 ml-4 relative z-10">
              <div className="relative h-24 w-24 rounded-full border-4 border-background bg-secondary flex items-center justify-center overflow-hidden shadow-lg group">
                {profile.logo_url ? <Image src={profile.logo_url} alt="Logo" fill className="object-cover" /> : <Store className="h-8 w-8 text-muted-foreground" />}
                <label className="absolute inset-0 cursor-pointer flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
                  {uploadingLogo ? <Loader2 className="h-6 w-6 animate-spin text-white" /> : <UploadCloud className="h-6 w-6 text-white" />}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if(f) uploadImage(f, 'logo'); }} disabled={uploadingLogo} />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">{isFreelancer ? 'Display Name' : 'Business Name'}</label>
              <input type="text" required value={profile.business_name} onChange={e => setProfile({...profile, business_name: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary transition-all" placeholder="e.g. John Doe" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">Location</label>
              <input type="text" required value={profile.based_city} onChange={e => setProfile({...profile, based_city: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary transition-all" placeholder="e.g. Lagos" />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">Bio / Description</label>
            <textarea rows={4} value={profile.bio} onChange={e => setProfile({...profile, bio: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary resize-none transition-all" placeholder={isFreelancer ? "Tell clients about your skills, experience, and what you can build..." : "Tell buyers about your store..."} />
          </div>

          {/* FREELANCER SPECIFIC FIELDS */}
          {isFreelancer && (
            <div className="space-y-4 border-t border-border pt-6">
              <h3 className="text-lg font-bold flex items-center gap-2"><Briefcase className="h-5 w-5 text-primary" /> Professional Details</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-foreground"><DollarSign className="h-3 w-3" /> Hourly Rate (₦)</label>
                  <input type="number" value={profile.hourly_rate} onChange={e => setProfile({...profile, hourly_rate: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder="e.g. 5000" />
                </div>
                <div>
                  <label className="mb-2 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-foreground"><Award className="h-3 w-3" /> Experience Level</label>
                  <select value={profile.experience_level} onChange={e => setProfile({...profile, experience_level: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary">
                    {EXP_LEVELS.map(lvl => <option key={lvl} value={lvl}>{lvl}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-foreground">Skills (Comma separated)</label>
                <input type="text" value={profile.skills} onChange={e => setProfile({...profile, skills: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder="e.g. React, Node.js, UI/UX, Figma" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-foreground"><Languages className="h-3 w-3" /> Languages</label>
                  <input type="text" value={profile.languages} onChange={e => setProfile({...profile, languages: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder="e.g. English, Yoruba" />
                </div>
                <div>
                  <label className="mb-2 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-foreground"><CalendarDays className="h-3 w-3" /> Availability</label>
                  <select value={profile.availability} onChange={e => setProfile({...profile, availability: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary">
                    <option value="Available">Available Now</option>
                    <option value="Busy">Busy (Limited Slots)</option>
                    <option value="Unavailable">Not Available</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STORE SPECIFIC FIELDS */}
          {!isFreelancer && (
            <>
              <div className="border-t border-border pt-6">
                <label className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground"><Palette className="h-4 w-4 text-primary" /> Store Theme Color</label>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-3 mb-4">
                  {PRESET_COLORS.map(c => (
                    <button key={c.hex} type="button" onClick={() => setProfile({...profile, theme_color: c.hex})} className={cn("flex flex-col items-center justify-center p-2 rounded-xl border transition-all", profile.theme_color === c.hex ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border hover:border-primary/50")}>
                      <div className="h-8 w-8 rounded-full mb-1 shadow-sm flex items-center justify-center" style={{ backgroundColor: c.hex }}>{profile.theme_color === c.hex && <Check className="h-4 w-4 text-white" />}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold uppercase tracking-wide text-foreground">Categories (Max 5)</label>
                <div className="flex flex-wrap gap-2">
                  {dbCategories.map(cat => (
                    <button key={cat} type="button" onClick={() => toggleCategory(cat)} className={cn("rounded-full px-4 py-1.5 text-xs font-semibold transition-colors border", profile.categories.includes(cat) ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-secondary")}>{cat}</button>
                  ))}
                </div>
              </div>
            </>
          )}

        </form>

        {/* SWITCH MODE SECTION */}
        <div className="bg-card border border-border rounded-3xl p-6 md:p-8 shadow-sm">
          <h3 className="text-lg font-bold mb-2 flex items-center gap-2"><RefreshCw className="h-5 w-5 text-primary" /> Switch Account Mode</h3>
          <p className="text-sm text-muted-foreground mb-4">Currently you are a <strong>{isFreelancer ? 'Freelancer' : 'Store Owner'}</strong>.</p>
          
          {profile.mode_switch_status === 'pending' ? (
            <div className="bg-yellow-500/10 border border-yellow-500/20 text-yellow-600 px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-2"><Clock className="h-4 w-4" /> Your request is pending Admin approval.</div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3">
              <input value={switchReason} onChange={e => setSwitchReason(e.target.value)} placeholder="Why do you want to switch?" className="flex-1 bg-background border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50" />
              <button onClick={handleRequestSwitch} disabled={isRequestingSwitch} className="bg-primary text-primary-foreground px-5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors">
                {isRequestingSwitch ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Request Switch
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}