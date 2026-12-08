'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { ListingGrid, SkeletonGrid } from '@/features/marketplace/grid';
import { MarketplaceTabs } from '@/components/marketplace-tabs';
import { Search, Briefcase, Wrench, Sparkles, Shirt, Laptop, Flame, BookOpen, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const GIG_CATEGORIES = [
  { name: 'Repairs', icon: Wrench, color: 'text-blue-500' },
  { name: 'Design', icon: Sparkles, color: 'text-purple-500' },
  { name: 'Tailoring', icon: Shirt, color: 'text-pink-500' },
  { name: 'Tech', icon: Laptop, color: 'text-teal-500' },
  { name: 'Events', icon: Flame, color: 'text-orange-500' },
  { name: 'Tutoring', icon: BookOpen, color: 'text-yellow-500' },
];

export default function GigsPage() {
  const router = useRouter();
  const [gigs, setGigs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    async function fetchGigs() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); setLoading(false); return; }

      let query = supabase
        .from('listings')
        .select(`*, users(name, verification_level, seller_profiles(business_name))`)
        .eq('status', 'active')
        .or('category.ilike.services,category.ilike.gigs');

      if (searchQuery.trim()) {
        query = query.ilike('title', `%${searchQuery.trim()}%`);
      }

      const { data } = await query.order('created_at', { ascending: false });
      setGigs(data || []);
      setLoading(false);
    }
    
    const timer = setTimeout(() => { fetchGigs(); }, 400);
    return () => clearTimeout(timer);
  }, [router, searchQuery]);

  return (
    <div className="min-h-screen bg-[#09090b] pb-24">
      <MarketplaceTabs />

      <div className="relative pt-8 pb-8 px-5 overflow-hidden border-b border-white/5">
        <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-teal-500/20 blur-[80px] rounded-full" />
        <div className="relative z-10 max-w-xl mx-auto">
          <div className="flex items-center gap-2 mb-1">
            <Briefcase className="h-5 w-5 text-teal-400" />
            <h1 className="text-2xl font-black text-white tracking-tight">Hire a Pro</h1>
          </div>
          <p className="text-xs text-zinc-400 font-medium mb-6">Find trusted freelancers, artisans, and services.</p>
          
          <div className="relative flex items-center w-full h-12 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md overflow-hidden">
            <Search className="absolute left-4 h-4 w-4 text-zinc-400" />
            <input type="text" placeholder="Search for a service..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full h-full bg-transparent pl-10 pr-4 text-white placeholder:text-zinc-500 focus:outline-none text-sm font-medium" />
          </div>
        </div>
      </div>

      <div className="px-4 max-w-xl mx-auto pt-6 space-y-8">
        {!searchQuery && (
          <div>
            <h2 className="text-sm font-bold text-white mb-3">Browse Services</h2>
            <div className="grid grid-cols-3 gap-3">
              {GIG_CATEGORIES.map((cat, idx) => (
                <button key={idx} onClick={() => setSearchQuery(cat.name)} className="flex flex-col items-center justify-center p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                  <cat.icon className={cn("h-6 w-6 mb-2", cat.color)} />
                  <span className="text-[11px] font-bold text-white">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {loading ? <SkeletonGrid count={4} /> : gigs.length === 0 ? (
           <div className="text-center py-20 text-zinc-500">
             <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-20" />
             <p className="text-sm">No services found.</p>
           </div>
        ) : <ListingGrid listings={gigs} />}
      </div>
    </div>
  );
}