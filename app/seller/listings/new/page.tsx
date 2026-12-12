'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { Loader2, Upload, X, ArrowLeft, AlertCircle, Lock, Briefcase, PlusCircle, Clock, RefreshCcw, Tag } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const FALLBACK_CATEGORIES = [{ id: '1', name: 'Fashion' }, { id: '2', name: 'Electronics' }, { id: '3', name: 'Gadgets' }, { id: '4', name: 'Home' }, { id: '5', name: 'Services' }, { id: '6', name: 'Gigs' }, { id: '7', name: 'Vehicles' }, { id: '8', name: 'Transport' }, { id: '9', name: 'Food' }, { id: '10', name: 'Beauty' }, { id: '11', name: 'Health' }, { id: '12', name: 'Tutorials' }, { id: '13', name: 'Others' }];

export default function SellerNewListingPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<any[]>(FALLBACK_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isAtLimit, setIsAtLimit] = useState(false);
  const [isFreelancer, setIsFreelancer] = useState(false);

  const [form, setForm] = useState({ 
    title: '', 
    price: '', 
    category: '', 
    description: '', 
    price_negotiable: false,
    delivery_time: '',
    revisions: '',
    tags: ''
  });

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    async function fetchData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }

      const { data: userData } = await supabase.from('users').select('account_mode').eq('id', user.id).single();
      const isPro = userData?.account_mode === 'freelancer';
      setIsFreelancer(isPro);

      const maxLimit = isPro ? 10 : 20;

      const { count } = await supabase.from('listings').select('*', { count: 'exact', head: true }).eq('seller_id', user.id).eq('status', 'active');

      if (count !== null && count >= maxLimit) {
        setIsAtLimit(true);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.from('categories').select('*').eq('active', true).order('name');
      if (!error && data && data.length > 0) setCategories(data);
      
      if (isPro) setForm(prev => ({ ...prev, category: 'Gigs' }));
      setLoading(false);
    }
    fetchData();
  }, [router]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return;
    const selectedFiles = Array.from(e.target.files);
    const newFiles = [...files, ...selectedFiles].slice(0, 6);
    setFiles(newFiles);
    const newPreviews = newFiles.map(file => URL.createObjectURL(file));
    setPreviews(newPreviews);
  }

  function removeImage(index: number) {
    const newFiles = files.filter((_, i) => i !== index);
    const newPreviews = previews.filter((_, i) => i !== index);
    setFiles(newFiles);
    setPreviews(newPreviews);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) { setErrorMsg('Please upload at least one photo.'); return; }

    setSaving(true);
    setErrorMsg('');
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/login'); return; }

    try {
      const { data: existingProfile } = await supabase.from('seller_profiles').select('user_id').eq('user_id', user.id).maybeSingle();
      if (!existingProfile) {
        await supabase.from('seller_profiles').insert({
          user_id: user.id, business_name: 'My Store', real_name: 'Seller', based_country: 'NG', based_city: 'Lagos'
        });
      }

      const uploadedUrls: string[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', 'primemart_preset');

        const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
        const data = await res.json();
        if (data.secure_url && data.secure_url.startsWith('http')) {
          uploadedUrls.push(data.secure_url);
        }
      }

      if (uploadedUrls.length === 0) throw new Error('Image upload failed.');

      const finalCategory = isFreelancer && form.category === 'Others' ? 'Gigs' : form.category;
      const parsedTags = form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [];

      const { error } = await supabase.from('listings').insert({
        seller_id: user.id,
        title: form.title,
        price: Number(form.price),
        category: finalCategory,
        description: form.description,
        price_negotiable: isFreelancer ? false : form.price_negotiable,
        images: uploadedUrls,
        status: 'active',
        // NEW FREELANCER FIELDS
        delivery_time: isFreelancer ? form.delivery_time : null,
        revisions: isFreelancer ? form.revisions : null,
        tags: parsedTags
      });

      if (error) throw new Error(`Database Error: ${error.message}`);
      router.push('/seller/listings');
    } catch (err: any) {
      setErrorMsg(err.message || 'Something went wrong.');
      setSaving(false);
    }
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  if (isAtLimit) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="glass-card rounded-3xl p-12">
          <Lock className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Limit Reached</h1>
          <p className="text-muted-foreground mb-8">You have reached the maximum limit of {isFreelancer ? '10' : '20'} active {isFreelancer ? 'gigs' : 'listings'}.</p>
          <Link href="/seller/listings" className="rounded-full bg-primary px-8 py-3 font-semibold text-primary-foreground">Go Back</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-12 pb-32">
      <Link href="/seller" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8"><ArrowLeft className="h-4 w-4" /> Back to Dashboard</Link>
      
      <div className="flex items-center gap-3 mb-8">
        {isFreelancer ? <Briefcase className="h-8 w-8 text-teal-500" /> : <PlusCircle className="h-8 w-8 text-primary" />}
        <h1 className="text-3xl font-bold text-foreground">{isFreelancer ? 'Create a Gig' : 'Create a Listing'}</h1>
      </div>

      {errorMsg && <div className="mb-6 flex items-center gap-2 rounded-xl bg-red-500/10 p-4 text-red-500"><AlertCircle className="h-5 w-5 shrink-0" /><p className="text-sm">{errorMsg}</p></div>}

      <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-8 space-y-6">
        <div>
          <label className="block text-sm font-medium mb-3">Cover Image (Max 6)</label>
          <div className="grid grid-cols-3 gap-3 mb-3">
            {previews.map((preview, i) => (
              <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-secondary">
                <Image src={preview} alt="Preview" fill className="object-cover" />
                <button type="button" onClick={() => removeImage(i)} className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full hover:bg-black"><X className="h-4 w-4" /></button>
              </div>
            ))}
            {files.length < 6 && (
              <label className="aspect-square rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center cursor-pointer hover:bg-secondary/50 transition-colors">
                <Upload className="h-6 w-6 text-muted-foreground mb-2" />
                <span className="text-xs text-muted-foreground text-center px-1">Upload</span>
                <input type="file" multiple accept="image/*" className="hidden" onChange={handleFileChange} />
              </label>
            )}
          </div>
        </div>

        <div><label className="mb-2 block text-sm font-medium">{isFreelancer ? 'Gig Title' : 'Listing Title'}</label><input type="text" required value={form.title} onChange={e => setForm({...form, title: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder={isFreelancer ? "e.g. I will build a modern React website for your business" : "e.g. iPhone 13 Pro Max 256GB"} /></div>

        <div className="grid grid-cols-2 gap-4">
          <div><label className="mb-2 block text-sm font-medium">{isFreelancer ? 'Starting Price (₦)' : 'Price (₦)'}</label><input type="number" required value={form.price} onChange={e => setForm({...form, price: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" placeholder="50000" /></div>
          <div><label className="mb-2 block text-sm font-medium">Category</label><select required value={form.category} onChange={e => setForm({...form, category: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"><option value="" disabled>Select category</option>{categories.map(c => <option key={c.id} value={c.name || c.slug || c.id}>{c.name}</option>)}</select></div>
        </div>

        {/* FREELANCER SPECIFIC FIELDS */}
        {isFreelancer && (
          <div className="grid grid-cols-2 gap-4 bg-teal-500/5 p-4 rounded-2xl border border-teal-500/20">
            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-bold text-teal-600 dark:text-teal-400"><Clock className="h-4 w-4" /> Delivery Time</label>
              <input type="text" required value={form.delivery_time} onChange={e => setForm({...form, delivery_time: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-teal-500" placeholder="e.g. 3 Days" />
            </div>
            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-bold text-teal-600 dark:text-teal-400"><RefreshCcw className="h-4 w-4" /> Revisions</label>
              <input type="text" required value={form.revisions} onChange={e => setForm({...form, revisions: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-teal-500" placeholder="e.g. 2 Revisions" />
            </div>
            <div className="col-span-2">
              <label className="mb-2 flex items-center gap-2 text-sm font-bold text-teal-600 dark:text-teal-400"><Tag className="h-4 w-4" /> Tech Stack / Tags (Comma separated)</label>
              <input type="text" value={form.tags} onChange={e => setForm({...form, tags: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-teal-500" placeholder="e.g. React, Node.js, Tailwind" />
            </div>
          </div>
        )}

        {!isFreelancer && <div className="flex items-center gap-2"><input type="checkbox" id="negotiable" checked={form.price_negotiable} onChange={e => setForm({...form, price_negotiable: e.target.checked})} className="h-4 w-4 rounded border-border text-primary focus:ring-primary" /><label htmlFor="negotiable" className="text-sm font-medium cursor-pointer">Price is negotiable</label></div>}

        <div><label className="mb-2 block text-sm font-medium">{isFreelancer ? 'Gig Description' : 'Description'}</label><textarea required rows={5} value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary resize-none" placeholder={isFreelancer ? "Describe exactly what the client will get, your tech stack, and delivery time..." : "Describe your item..."} /></div>

        <button type="submit" disabled={saving} className={cn("w-full rounded-xl py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50 flex justify-center items-center gap-2", isFreelancer ? "bg-teal-500 hover:bg-teal-600" : "bg-primary")}>{saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : (isFreelancer ? 'Publish Gig' : 'Post Listing')}</button>
      </form>
    </div>
  );
}