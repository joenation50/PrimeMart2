'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { 
  Loader2, Palette, Check, Save, Store, 
  ArrowLeft, AlertCircle, CheckCircle2 
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const PRESET_COLORS = [
  { name: 'Prime Green', hex: '#22c55e' },
  { name: 'Ocean Blue', hex: '#3b82f6' },
  { name: 'Royal Purple', hex: '#a855f7' },
  { name: 'Sunset Orange', hex: '#f97316' },
  { name: 'Rose Red', hex: '#ef4444' },
  { name: 'Midnight Black', hex: '#18181b' },
  { name: 'Golden Yellow', hex: '#eab308' },
  { name: 'Teal', hex: '#14b8a6' },
];

export default function SellerSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [themeColor, setThemeColor] = useState('#22c55e');
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    async function loadProfile() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data } = await supabase
        .from('seller_profiles')
        .select('business_name, theme_color')
        .eq('user_id', user.id)
        .single();

      if (data) {
        setProfile(data);
        setThemeColor(data.theme_color || '#22c55e');
      }
      setLoading(false);
    }
    loadProfile();
  }, [router]);

  async function handleSave() {
    setSaving(true);
    setMessage({ type: '', text: '' });
    
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    const { error } = await supabase
      .from('seller_profiles')
      .update({ theme_color: themeColor })
      .eq('user_id', user.id);

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ type: 'success', text: 'Store theme updated successfully!' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    }
    setSaving(false);
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <Link href="/seller" className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">Store Settings</h1>
        </div>
        <button 
          onClick={handleSave} 
          disabled={saving}
          className="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save
        </button>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-8 space-y-8">
        {message.text && (
          <div className={cn(
            "flex items-center gap-2 rounded-xl p-4 border",
            message.type === 'error' ? "bg-red-500/10 border-red-500/20 text-red-500" : "bg-green-500/10 border-green-500/20 text-green-500"
          )}>
            {message.type === 'error' ? <AlertCircle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            <p className="text-sm font-medium">{message.text}</p>
          </div>
        )}

        <div className="rounded-3xl bg-card border border-border p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Palette className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Store Theme Color</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Choose a color that matches your brand. This color will be used for your "Message Store" button, profile ring, and background glow.
          </p>

          <div className="grid grid-cols-4 gap-4 mb-8">
            {PRESET_COLORS.map((color) => (
              <button
                key={color.hex}
                onClick={() => setThemeColor(color.hex)}
                className={cn(
                  "group relative flex flex-col items-center justify-center p-3 rounded-2xl border transition-all",
                  themeColor === color.hex ? "border-primary bg-primary/5" : "border-border hover:border-primary/30 bg-secondary/50"
                )}
              >
                <div 
                  className="h-10 w-10 rounded-full shadow-sm mb-2 transition-transform group-hover:scale-110"
                  style={{ backgroundColor: color.hex }}
                />
                <span className="text-[10px] font-bold text-muted-foreground">{color.name}</span>
                {themeColor === color.hex && (
                  <div className="absolute top-2 right-2 bg-primary text-primary-foreground rounded-full p-0.5">
                    <Check className="h-3 w-3" />
                  </div>
                )}
              </button>
            ))}
          </div>

          <div className="border-t border-border pt-6">
            <label className="text-sm font-bold text-foreground block mb-3">Or pick a custom color:</label>
            <div className="flex items-center gap-4">
              <input 
                type="color" 
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="h-14 w-14 rounded-xl cursor-pointer bg-transparent border-0 p-0"
                style={{ appearance: 'none' }}
              />
              <div className="flex-1">
                <input 
                  type="text" 
                  value={themeColor}
                  onChange={(e) => setThemeColor(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground uppercase font-mono focus:outline-none focus:border-primary/50"
                  placeholder="#22c55e"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-card border border-border p-6 shadow-sm text-center">
          <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-6">Live Preview</h3>
          
          <div 
            className="mx-auto mb-4 h-24 w-24 rounded-full border-4 border-background shadow-lg flex items-center justify-center"
            style={{ boxShadow: `0 0 0 4px ${themeColor}40` }}
          >
            <span className="text-3xl font-black" style={{ color: themeColor }}>
              {profile?.business_name?.charAt(0) || 'S'}
            </span>
          </div>
          
          <h4 className="text-xl font-extrabold text-foreground mb-4">{profile?.business_name || 'Your Store'}</h4>
          
          <button 
            className="w-full max-w-xs mx-auto flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-lg pointer-events-none"
            style={{ backgroundColor: themeColor, boxShadow: `0 10px 25px -5px ${themeColor}50` }}
          >
            Message Store
          </button>
        </div>
      </div>
    </div>
  );
}