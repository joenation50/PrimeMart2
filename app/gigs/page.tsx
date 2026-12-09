'use client';

import { useEffect, useState, useMemo } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Search, Briefcase, Wrench, Sparkles, Shirt, Laptop, Flame, BookOpen,
  Loader2, X, Star, CheckCircle2, Eye, TrendingUp, Clock,
  SlidersHorizontal, ArrowUpDown, ArrowLeft, ShieldCheck, Zap, Award
} from 'lucide-react';
import { cn } from '@/lib/utils';

const GIG_CATEGORIES = [
  { name: 'Repairs',  icon: Wrench,   color: 'text-blue-400' },
  { name: 'Design',   icon: Sparkles, color: 'text-purple-400' },
  { name: 'Tailoring',icon: Shirt,    color: 'text-pink-400' },
  { name: 'Tech',     icon: Laptop,   color: 'text-teal-400' },
  { name: 'Events',   icon: Flame,    color: 'text-orange-400' },
  { name: 'Tutoring', icon: BookOpen, color: 'text-yellow-400' },
];

type SortOption = 'popular' | 'new' | 'price_asc' | 'price_desc';

const SORT_OPTIONS: { id: SortOption; label: string; icon: any }[] = [
  { id: 'popular',    label: 'Popular',   icon: TrendingUp },
  { id: 'new',        label: 'Newest',    icon: Clock },
  { id: 'price_asc',  label: 'Price ↑',   icon: ArrowUpDown },
  { id: 'price_desc', label: 'Price ↓',   icon: ArrowUpDown },
];

// ---------- Gig Card (Fiverr-style) ----------
function GigCard({ gig }: { gig: any }) {
  const seller = gig.users;
  const profile = Array.isArray(seller?.seller_profiles) ? seller.seller_profiles[0] : seller?.seller_profiles;
  const sellerName = profile?.business_name || seller?.name || 'Pro Seller';
  const sellerLogo = profile?.logo_url;
  const rating = Number(seller?.rating_avg) || 0;
  const ratingCount = Number(seller?.rating_count) || 0;
  const isVerified = seller?.verification_level === 'verified';
  const isNew = gig.created_at && (Date.now() - new Date(gig.created_at).getTime()) < 7 * 24 * 60 * 60 * 1000;
  const isOnline = seller?.last_active_at && (Date.now() - new Date(seller.last_active_at).getTime()) < 5 * 60 * 1000;
  const price = Number(gig.price) || 0;
  const image = gig.images?.[0];

  return (
    <Link href={`/listing/${gig.id}`} className="group block">
      <div className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden hover:border-teal-500/40 hover:bg-white/[0.04] transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-teal-500/10">
        
        {/* IMAGE */}
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-teal-500/20 to-emerald-500/5">
          {image ? (
            <Image
              src={image}
              alt={gig.title}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Briefcase className="h-12 w-12 text-white/10" />
            </div>
          )}

          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

          {/* TOP BADGES */}
          <div className="absolute top-2 left-2 right-2 flex items-start justify-between gap-2">
            {isNew && (
              <span className="px-2 py-0.5 rounded-full bg-teal-500 text-black text-[9px] font-black uppercase tracking-wider shadow-lg">
                New
              </span>
            )}
            {isVerified && (
              <span className="ml-auto flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur text-white text-[9px] font-bold border border-white/10">
                <CheckCircle2 className="h-2.5 w-2.5 text-teal-400" /> Verified
              </span>
            )}
          </div>

          {/* PRICE (bottom-left) */}
          <div className="absolute bottom-2.5 left-2.5">
            <p className="text-[9px] font-bold text-white/70 uppercase tracking-wider">From</p>
            <p className="text-lg font-black text-white leading-none drop-shadow-lg">
              ₦{price.toLocaleString()}
            </p>
          </div>

          {/* ONLINE DOT (bottom-right) */}
          {isOnline && (
            <div className="absolute bottom-3 right-2.5 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/70 backdrop-blur border border-white/10">
              <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-[8px] font-bold text-white">Online</span>
            </div>
          )}
        </div>

        {/* INFO */}
        <div className="p-3">
          {/* SELLER ROW */}
          <div className="flex items-center gap-2 mb-2">
            <div className="relative h-6 w-6 rounded-full overflow-hidden bg-white/10 shrink-0 border border-white/10">
              {sellerLogo ? (
                <Image src={sellerLogo} alt={sellerName} fill className="object-cover" />
              ) : (
                <span className="text-[10px] font-bold text-white flex items-center justify-center h-full">
                  {sellerName.charAt(0)}
                </span>
              )}
            </div>
            <span className="text-[11px] font-bold text-white/80 truncate">{sellerName}</span>
            {rating > 0 && (
              <>
                <span className="ml-auto flex items-center gap-0.5 text-[10px] font-bold text-yellow-400 shrink-0">
                  <Star className="h-3 w-3 fill-yellow-400" /> {rating.toFixed(1)}
                </span>
                <span className="text-[9px] text-white/40 shrink-0">({ratingCount})</span>
              </>
            )}
          </div>

          {/* TITLE */}
          <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug group-hover:text-teal-400 transition-colors">
            {gig.title}
          </h3>

          {/* META */}
          <div className="flex items-center gap-2 mt-2 text-[10px] text-white/40">
            {gig.category && (
              <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 truncate">
                {gig.category}
              </span>
            )}
            {gig.views > 0 && (
              <span className="flex items-center gap-1 shrink-0">
                <Eye className="h-3 w-3" /> {gig.views}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

// ---------- Gig Skeleton ----------
function GigSkeleton() {
  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden animate-pulse">
      <div className="aspect-[4/3] bg-white/5" />
      <div className="p-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-white/5" />
          <div className="h-2 w-20 bg-white/5 rounded" />
        </div>
        <div className="h-3 bg-white/5 rounded w-full" />
        <div className="h-3 bg-white/5 rounded w-3/4" />
      </div>
    </div>
  );
}

// ---------- MAIN PAGE ----------
export default function GigsPage() {
  const router = useRouter();
  const [gigs, setGigs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeSort, setActiveSort] = useState<SortOption>('popular');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Fetch gigs once
  useEffect(() => {
    async function fetchGigs() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); setLoading(false); return; }

      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          users(
            id, name, verification_level, rating_avg, rating_count, last_active_at,
            seller_profiles(business_name, logo_url)
          )
        `)
        .eq('status', 'active')
        .or('category.ilike.%service%,category.ilike.%gig%')
        .order('created_at', { ascending: false });

      if (!error && data) setGigs(data as any[]);
      setLoading(false);
    }
    fetchGigs();
  }, [router]);

  // Client-side filter (instant)
  const filteredGigs = useMemo(() => {
    let result = [...gigs];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(g =>
        g.title?.toLowerCase().includes(q) ||
        g.description?.toLowerCase().includes(q) ||
        g.category?.toLowerCase().includes(q) ||
        g.users?.seller_profiles?.business_name?.toLowerCase().includes(q) ||
        g.users?.name?.toLowerCase().includes(q)
      );
    }

    if (activeCategory !== 'All') {
      result = result.filter(g =>
        g.category?.toLowerCase().includes(activeCategory.toLowerCase())
      );
    }

    const min = parseFloat(minPrice);
    const max = parseFloat(maxPrice);
    if (!isNaN(min)) result = result.filter(g => Number(g.price) >= min);
    if (!isNaN(max)) result = result.filter(g => Number(g.price) <= max);

    switch (activeSort) {
      case 'popular':
        result.sort((a, b) => (b.views || 0) - (a.views || 0));
        break;
      case 'new':
        result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case 'price_asc':
        result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
        break;
      case 'price_desc':
        result.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
        break;
    }

    return result;
  }, [gigs, searchQuery, activeCategory, activeSort, minPrice, maxPrice]);

  // Featured: top-rated, fallback to most-viewed
  const featuredGigs = useMemo(() => {
    const rated = gigs.filter(g => (g.users?.rating_avg || 0) > 0);
    if (rated.length >= 3) {
      return [...rated]
        .sort((a, b) => (b.users?.rating_avg || 0) - (a.users?.rating_avg || 0))
        .slice(0, 6);
    }
    return [...gigs].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 6);
  }, [gigs]);

  const hasActiveFilters = searchQuery.trim() || activeCategory !== 'All' || minPrice || maxPrice;
  const clearFilters = () => {
    setSearchQuery('');
    setActiveCategory('All');
    setMinPrice('');
    setMaxPrice('');
    setActiveSort('popular');
  };

  return (
    <div className="min-h-screen bg-[#09090b] pb-24">
      
      {/* ============ STICKY HEADER ============ */}
      <header className="sticky top-0 z-50 bg-[#09090b]/95 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-5xl mx-auto px-3 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.back()}
              className="p-2 -ml-1 rounded-full hover:bg-white/5 transition-colors text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="flex-1 relative flex items-center h-11 rounded-xl bg-white/5 border border-white/10 focus-within:border-teal-500/50 transition-all">
              <Search className="absolute left-3 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search for a service..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-full bg-transparent pl-9 pr-9 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 p-1 rounded-full bg-white/10 text-zinc-400 hover:bg-white/20"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "relative p-2.5 rounded-xl border transition-all",
                showFilters || minPrice || maxPrice
                  ? "bg-teal-500/20 border-teal-500/40 text-teal-400"
                  : "bg-white/5 border-white/10 text-white hover:bg-white/10"
              )}
            >
              <SlidersHorizontal className="h-5 w-5" />
              {(minPrice || maxPrice) && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-teal-400" />
              )}
            </button>
          </div>

          {/* Filter Drawer */}
          {showFilters && (
            <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-2 animate-in slide-in-from-top-2 duration-200">
              <input
                type="number"
                placeholder="Min ₦"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="flex-1 h-10 rounded-lg bg-white/5 border border-white/10 px-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-teal-500/50"
              />
              <span className="text-zinc-500 text-sm">—</span>
              <input
                type="number"
                placeholder="Max ₦"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="flex-1 h-10 rounded-lg bg-white/5 border border-white/10 px-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-teal-500/50"
              />
              {(minPrice || maxPrice) && (
                <button
                  onClick={() => { setMinPrice(''); setMaxPrice(''); }}
                  className="px-3 h-10 rounded-lg bg-white/5 border border-white/10 text-[11px] font-bold text-white hover:bg-white/10"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* ============ HERO (only when no filters) ============ */}
      {!hasActiveFilters && (
        <section className="relative px-4 pt-8 pb-6 overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-teal-500/15 blur-[100px] rounded-full pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-500/10 blur-[100px] rounded-full pointer-events-none" />
          
          <div className="relative max-w-5xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/20 mb-4">
              <Zap className="h-3 w-3 text-teal-400 fill-teal-400" />
              <span className="text-[10px] font-black text-teal-400 uppercase tracking-widest">
                Nigeria's Service Marketplace
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white leading-[1.05] tracking-tight">
              Find the perfect <span className="text-teal-400 italic">pro</span> for any job.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-400 max-w-lg">
              Trusted artisans, designers, technicians and tutors — all in one place.
            </p>

            {/* Trust signals */}
            <div className="flex flex-wrap gap-2 mt-5">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                <ShieldCheck className="h-4 w-4 text-teal-400" />
                <span className="text-[11px] font-bold text-white">Verified Pros</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                <Award className="h-4 w-4 text-yellow-400" />
                <span className="text-[11px] font-bold text-white">Quality Rated</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                <Zap className="h-4 w-4 text-orange-400" />
                <span className="text-[11px] font-bold text-white">Fast Response</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============ CATEGORY PILLS ============ */}
      <section className="px-4 pt-4 pb-2">
        <div className="max-w-5xl mx-auto">
          <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              onClick={() => setActiveCategory('All')}
              className={cn(
                "shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all border",
                activeCategory === 'All'
                  ? "bg-teal-500 text-black border-teal-500 shadow-lg shadow-teal-500/25"
                  : "bg-white/5 text-white border-white/10 hover:bg-white/10"
              )}
            >
              All Services
            </button>
            {GIG_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.name}
                  onClick={() => setActiveCategory(cat.name)}
                  className={cn(
                    "shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all border",
                    activeCategory === cat.name
                      ? "bg-teal-500 text-black border-teal-500 shadow-lg shadow-teal-500/25"
                      : "bg-white/5 text-white border-white/10 hover:bg-white/10"
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5", activeCategory === cat.name ? "text-black" : cat.color)} />
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============ SORT PILLS ============ */}
      <section className="px-4 pb-4">
        <div className="max-w-5xl mx-auto">
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {SORT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  onClick={() => setActiveSort(opt.id)}
                  className={cn(
                    "shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all border",
                    activeSort === opt.id
                      ? "bg-white/10 text-white border-white/20"
                      : "bg-transparent text-zinc-500 border-white/5 hover:text-white hover:border-white/10"
                  )}
                >
                  <Icon className="h-3 w-3" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============ FEATURED CAROUSEL ============ */}
      {!hasActiveFilters && featuredGigs.length > 0 && (
        <section className="px-4 pt-4 pb-6">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Award className="h-4 w-4 text-yellow-400" />
                Top Rated Pros
              </h2>
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                Handpicked
              </span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {featuredGigs.map((gig) => (
                <div key={gig.id} className="w-[240px] sm:w-[260px] shrink-0">
                  <GigCard gig={gig} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============ MAIN RESULTS ============ */}
      <section className="px-4 pb-10">
        <div className="max-w-5xl mx-auto">
          
          {/* Results header */}
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-black text-white">
                {loading ? 'Loading services…' : hasActiveFilters ? `${filteredGigs.length} result${filteredGigs.length === 1 ? '' : 's'}` : `All Services (${gigs.length})`}
              </h2>
              {hasActiveFilters && (
                <p className="text-[10px] text-zinc-500 mt-0.5">
                  {searchQuery && `"${searchQuery}"`}
                  {activeCategory !== 'All' && ` · ${activeCategory}`}
                  {(minPrice || maxPrice) && ` · ₦${minPrice || 0}–₦${maxPrice || '∞'}`}
                </p>
              )}
            </div>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="text-[11px] font-bold text-teal-400 hover:text-teal-300 transition-colors"
              >
                Reset
              </button>
            )}
          </div>

          {/* Grid */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {Array.from({ length: 8 }).map((_, i) => <GigSkeleton key={i} />)}
            </div>
          ) : filteredGigs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
              <div className="h-20 w-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                <Briefcase className="h-9 w-9 text-white/20" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">No services match</h3>
              <p className="text-sm text-zinc-500 max-w-xs mb-5">
                Try adjusting your filters or search terms to find what you need.
              </p>
              <button
                onClick={clearFilters}
                className="px-5 py-2.5 rounded-xl bg-teal-500 text-black text-xs font-black hover:bg-teal-400 transition-colors"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredGigs.map((gig) => <GigCard key={gig.id} gig={gig} />)}
            </div>
          )}

        </div>
      </section>

    </div>
  );
}