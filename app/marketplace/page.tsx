'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { ListingCard, SkeletonGrid } from '@/features/marketplace/grid';
import { 
  Search, AlertCircle, Shirt, Smartphone, Home, Wrench, Car, Tag, CheckCircle2, Store,
  Soup, Flower2, Truck, HeartPulse, BookOpen, Laptop, ArrowRight, Sparkles, TrendingUp, X,
  Zap, Loader2, Briefcase, Users, MessageCircle, ShoppingBag, ChevronRight, MapPin, Settings, Bell
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

// --- App-like Category Icons ---
const getCategoryStyle = (name: string = '') => {
  const normalized = name.toLowerCase();
  if (normalized.includes('fashion')) return { icon: Shirt, color: 'text-pink-500', bg: 'bg-pink-500/10' };
  if (normalized.includes('electronic')) return { icon: Smartphone, color: 'text-blue-500', bg: 'bg-blue-500/10' };
  if (normalized.includes('gadget')) return { icon: Laptop, color: 'text-indigo-500', bg: 'bg-indigo-500/10' };
  if (normalized.includes('home')) return { icon: Home, color: 'text-orange-500', bg: 'bg-orange-500/10' };
  if (normalized.includes('service') || normalized.includes('gig')) return { icon: Briefcase, color: 'text-teal-500', bg: 'bg-teal-500/10' };
  if (normalized.includes('vehicle') || normalized.includes('car')) return { icon: Car, color: 'text-yellow-500', bg: 'bg-yellow-500/10' };
  if (normalized.includes('transport')) return { icon: Truck, color: 'text-amber-500', bg: 'bg-amber-500/10' };
  if (normalized.includes('food')) return { icon: Soup, color: 'text-orange-600', bg: 'bg-orange-600/10' };
  if (normalized.includes('beauty')) return { icon: Flower2, color: 'text-rose-500', bg: 'bg-rose-500/10' };
  if (normalized.includes('health')) return { icon: HeartPulse, color: 'text-red-500', bg: 'bg-red-500/10' };
  if (normalized.includes('tutorial')) return { icon: BookOpen, color: 'text-purple-500', bg: 'bg-purple-500/10' };
  if (normalized.includes('repair')) return { icon: Wrench, color: 'text-cyan-500', bg: 'bg-cyan-500/10' };
  return { icon: Tag, color: 'text-primary', bg: 'bg-primary/10' };
};

// --- Auto Scrolling App Carousel ---
function AutoScrollRow({ items }: { items: any[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!scrollRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      // Smoothly auto-scroll to the next item, reset if at the end
      scrollRef.current.scrollTo({ 
        left: scrollLeft + (scrollLeft + clientWidth >= scrollWidth - 24 ? -scrollLeft : 260), 
        behavior: 'smooth' 
      });
    }, 4500);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div ref={scrollRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => (
        <div key={item.id} className="w-[160px] shrink-0 snap-start sm:w-[190px]">
          <ListingCard listing={item} showFavorite />
        </div>
      ))}
    </div>
  );
}

export default function MarketplacePage() {
  const router = useRouter();
  
  // Data States
  const [banners, setBanners] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [hotDeals, setHotDeals] = useState<any[]>([]);
  const [newArrivals, setNewArrivals] = useState<any[]>([]);
  const [trendingListings, setTrendingListings] = useState<any[]>([]);
  const [verifiedSellers, setVerifiedSellers] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  
  // UI States
  const [loading, setLoading] = useState(true);
  const [showAllCategories, setShowAllCategories] = useState(false);

  useEffect(() => {
    async function fetchMarketplaceData() {
      const supabase = createBrowserSupabase();
      
      // 1. Get User
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { 
        router.push('/login'); 
        setLoading(false); 
        return; 
      }

      // 2. Fetch Profile (Safe)
      const { data: profile } = await supabase
        .from('users')
        .select('id, name, role, seller_profiles(business_name, logo_url)')
        .eq('id', user.id)
        .single();
      if (profile) setUserProfile(profile);

      // 3. Fetch Everything Else INDEPENDENTLY so one failure doesn't break the page
      try {
        // A. Admin Banners
        const { data: bData } = await supabase.from('banners').select('*').eq('active', true).order('created_at', { ascending: false });
        if (bData) setBanners(bData);

        // B. Categories
        const { data: cData } = await supabase.from('categories').select('*').eq('active', true).order('sort_order');
        if (cData) setCategories(cData);

        // C. Hot Deals (Negotiable Items)
        const { data: hData } = await supabase
          .from('listings')
          .select('*, users(name, verification_level, seller_profiles(business_name, logo_url))')
          .eq('status', 'active')
          .eq('price_negotiable', true)
          .not('category', 'ilike', '%service%')
          .not('category', 'ilike', '%gig%')
          .limit(10);
        if (hData) setHotDeals(hData);

        // D. New Arrivals
        const { data: nData } = await supabase
          .from('listings')
          .select('*, users(name, verification_level, seller_profiles(business_name, logo_url))')
          .eq('status', 'active')
          .not('category', 'ilike', '%service%')
          .not('category', 'ilike', '%gig%')
          .order('created_at', { ascending: false })
          .limit(10);
        if (nData) setNewArrivals(nData);

        // E. Trending (Most Viewed)
        const { data: tData } = await supabase
          .from('listings')
          .select('*, users(name, verification_level, seller_profiles(business_name, logo_url))')
          .eq('status', 'active')
          .not('category', 'ilike', '%service%')
          .not('category', 'ilike', '%gig%')
          .order('views', { ascending: false })
          .limit(10);
        if (tData) setTrendingListings(tData);

        // F. Verified Sellers
        const { data: vData } = await supabase
          .from('users')
          .select('id, name, store_slug, seller_code, verification_level, seller_profiles(business_name, logo_url, based_city)')
          .eq('verification_level', 'verified')
          .in('role', ['seller', 'admin'])
          .limit(10);
        if (vData) setVerifiedSellers(vData);

      } catch (error) {
        console.error("Marketplace Data Error:", error);
      } finally {
        setLoading(false);
      }
    }
    
    fetchMarketplaceData();
  }, [router]);

  const greetingName = userProfile?.role === 'seller' || userProfile?.role === 'admin' 
    ? (userProfile?.seller_profiles?.business_name || userProfile?.name || 'Seller') 
    : (userProfile?.name || 'Shopper');

  const visibleCategories = useMemo(() => showAllCategories ? categories : categories.slice(0, 8), [categories, showAllCategories]);

  // --- SKELETON LOADER (App Style) ---
  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-32">
        <div className="h-48 w-full bg-secondary/50 animate-pulse rounded-b-[2.5rem]" />
        <div className="px-5 -mt-14">
          <div className="h-14 w-full bg-card border border-border rounded-2xl animate-pulse shadow-xl" />
        </div>
        <div className="px-5 mt-8 space-y-10">
          <div>
             <div className="h-6 w-32 bg-secondary animate-pulse rounded mb-4" />
             <div className="grid grid-cols-4 gap-3">
                {[1,2,3,4].map(i => <div key={i} className="h-16 w-16 bg-secondary animate-pulse rounded-2xl mx-auto" />)}
             </div>
          </div>
          <div>
             <div className="h-6 w-40 bg-secondary animate-pulse rounded mb-4" />
             <div className="flex gap-4 overflow-hidden">
                {[1,2,3].map(i => <div key={i} className="w-[160px] h-[220px] bg-secondary animate-pulse rounded-2xl shrink-0" />)}
             </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-32 transition-colors duration-300">
      
      {/* 1. APP HEADER */}
      <div className="relative bg-gradient-to-br from-primary via-primary/90 to-emerald-950 pt-12 pb-24 px-5 rounded-b-[2.5rem] shadow-sm overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay pointer-events-none" />
        <div className="absolute top-[-50%] right-[-10%] w-64 h-64 bg-white/10 blur-[80px] rounded-full pointer-events-none" />
        
        <div className="relative z-10 flex items-center justify-between max-w-xl mx-auto">
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              Hi, {greetingName} <span className="text-2xl">👋</span>
            </h1>
            <p className="text-sm text-white/80 mt-1 font-medium">Discover amazing deals today.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/buyer/account" className="p-2.5 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-all backdrop-blur-md">
              <Settings className="h-5 w-5" />
            </Link>
            <Link href="/buyer/notifications" className="relative p-2.5 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-all backdrop-blur-md">
              <Bell className="h-5 w-5" />
              <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-red-500 border-2 border-emerald-600"></span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. FLOATING SEARCH BAR */}
      <div className="relative z-20 px-5 -mt-14 mb-8 max-w-xl mx-auto">
        <Link href="/search" className="flex items-center w-full h-14 rounded-2xl bg-card px-4 shadow-xl border border-border hover:border-primary/50 transition-all group">
          <Search className="h-5 w-5 text-muted-foreground mr-3 group-hover:text-primary transition-colors" />
          <span className="text-muted-foreground text-sm font-medium flex-1">Search products, stores...</span>
          <div className="h-6 w-px bg-border mx-3" />
          <span className="text-xs font-bold text-primary">Search</span>
        </Link>
      </div>

      <div className="px-5 max-w-xl mx-auto space-y-10">
        
        {/* 3. ADMIN BANNERS */}
        {banners.length > 0 ? (
          <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {banners.map((banner) => (
              <Link 
                key={banner.id} 
                href={banner.cta_url || '/marketplace'} 
                className="group relative flex h-[160px] w-[92%] sm:w-full shrink-0 snap-center overflow-hidden rounded-3xl bg-card border border-border shadow-sm"
              >
                {banner.image_url ? (
                  <Image src={banner.image_url} alt={banner.headline} fill className="object-cover opacity-90 group-hover:scale-105 transition-transform duration-700" />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-emerald-900/40" />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent z-10" />
                <div className="relative z-20 flex flex-col justify-center p-6 w-[85%]">
                  <h2 className="text-xl font-black text-white leading-tight drop-shadow-md">{banner.headline}</h2>
                  {banner.subtext && <p className="mt-1 text-xs text-zinc-200 line-clamp-2">{banner.subtext}</p>}
                  <div className="mt-3 flex items-center gap-1 text-primary text-[11px] font-bold bg-black/30 w-fit px-2 py-1 rounded-full backdrop-blur-sm">
                    {banner.cta_text || 'Shop Now'} <ArrowRight className="h-3 w-3" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          // Fallback if Admin hasn't added banners yet
          <div className="h-[160px] rounded-3xl bg-gradient-to-r from-primary/10 to-secondary flex flex-col items-center justify-center text-muted-foreground border border-border">
            <Sparkles className="h-8 w-8 mb-2 text-primary/40" />
            <p className="text-sm font-bold text-foreground">Welcome to PrimeMart</p>
            <p className="text-xs">Discover our latest products below.</p>
          </div>
        )}

        {/* 4. CATEGORIES */}
        {categories.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-primary" /> Categories
              </h2>
            </div>
            <div className="grid grid-cols-4 gap-y-6 gap-x-3">
              {visibleCategories.map((cat) => {
                const { icon: Icon, color, bg } = getCategoryStyle(cat.name);
                return (
                  <Link key={cat.id} href={`/search?category=${cat.name}`} className="group flex flex-col items-center gap-2">
                    <div className={cn("flex h-16 w-16 items-center justify-center rounded-[1.2rem] transition-all bg-card border border-border group-hover:border-primary/40 shadow-sm group-hover:shadow-md", bg)}>
                      <Icon className={cn("h-7 w-7", color)} strokeWidth={2} />
                    </div>
                    <span className="text-[11px] font-bold text-center truncate w-full px-1 text-foreground group-hover:text-primary transition-colors">{cat.name}</span>
                  </Link>
                );
              })}
            </div>
            {categories.length > 8 && (
              <button onClick={() => setShowAllCategories(!showAllCategories)} className="mt-5 mx-auto flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                {showAllCategories ? 'Show less' : 'View all categories'} <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", showAllCategories && "rotate-90")} />
              </button>
            )}
          </div>
        )}

        {/* 5. HOT DEALS CAROUSEL */}
        {hotDeals.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-2 tracking-tight">
                <Zap className="h-5 w-5 text-red-500" /> Hot Deals
              </h2>
              <Link href="/search?sort=deals" className="text-xs font-bold text-primary hover:underline">See all</Link>
            </div>
            <AutoScrollRow items={hotDeals} />
          </div>
        )}

        {/* 6. NEW ARRIVALS CAROUSEL */}
        {newArrivals.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-2 tracking-tight">
                <Sparkles className="h-5 w-5 text-amber-500" /> New Arrivals
              </h2>
              <Link href="/search?sort=newest" className="text-xs font-bold text-primary hover:underline">See all</Link>
            </div>
            <AutoScrollRow items={newArrivals} />
          </div>
        )}

        {/* 7. TRENDING NOW */}
        {trendingListings.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-2 tracking-tight">
                <TrendingUp className="h-5 w-5 text-orange-500" /> Trending Now
              </h2>
              <Link href="/search?sort=trending" className="text-xs font-bold text-primary hover:underline">See all</Link>
            </div>
            <AutoScrollRow items={trendingListings} />
          </div>
        )}

        {/* 8. VERIFIED SELLERS */}
        {verifiedSellers.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-2 tracking-tight">
                <CheckCircle2 className="h-5 w-5 text-primary" /> Verified Sellers
              </h2>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {verifiedSellers.map((seller) => {
                const storeName = seller.seller_profiles?.business_name || seller.name || 'Verified Store';
                const storeLogo = seller.seller_profiles?.logo_url;
                const storeSlug = seller.store_slug || seller.seller_code || seller.id;
                return (
                  <Link key={seller.id} href={`/store/${storeSlug}`} className="w-[120px] shrink-0 flex flex-col items-center justify-center rounded-2xl bg-card border border-border p-4 text-center hover:border-primary/40 hover:shadow-md transition-all shadow-sm">
                    <div className="relative mb-3 h-14 w-14 overflow-hidden rounded-full bg-secondary flex items-center justify-center border-2 border-primary/20 p-0.5">
                      <div className="relative w-full h-full rounded-full overflow-hidden">
                        {storeLogo ? <Image src={storeLogo} alt={storeName} fill className="object-cover" /> : <Store className="h-6 w-6 text-muted-foreground m-auto" />}
                      </div>
                    </div>
                    <h3 className="font-bold text-foreground text-[11px] truncate w-full">{storeName}</h3>
                    <p className="text-[9px] font-bold text-muted-foreground mt-1 uppercase tracking-wider truncate w-full flex items-center justify-center gap-1">
                      <MapPin className="h-2.5 w-2.5" /> {seller.seller_profiles?.based_city || 'Nigeria'}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* 9. CALL TO ACTION (Become a Seller) */}
        <div className="relative overflow-hidden rounded-[2rem] border border-primary/20 bg-primary/10 p-6 sm:p-8 mt-4">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/20 blur-2xl pointer-events-none" />
          <div className="relative flex flex-col items-start gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Sell smarter</p>
              <h2 className="mt-1 text-xl font-black tracking-tight text-foreground">Put your best products in front of serious buyers.</h2>
              <p className="mt-2 text-xs text-muted-foreground">Create a storefront, talk directly to customers, and grow with tools made for Nigerian sellers.</p>
            </div>
            <Link href="/seller/paywall" className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:scale-[1.03]">
              Start Selling <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}