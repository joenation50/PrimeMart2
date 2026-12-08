'use client';

import { useEffect, useState, useRef } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { ListingCard, ListingGrid, SkeletonGrid } from '@/features/marketplace/grid';
import { MarketplaceTabs } from '@/components/marketplace-tabs';
import { 
  Search, Bell, Settings, AlertCircle, Package,
  Shirt, Smartphone, Home, Wrench, Car, Tag, CheckCircle2, Store,
  Soup, Flower2, Truck, HeartPulse, BookOpen, Laptop, ArrowRight, Sparkles, TrendingUp, X,
  Zap, ThumbsUp, Loader2, Briefcase
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const getCategoryStyle = (name: string) => {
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
  return { icon: Tag, color: 'text-primary', bg: 'bg-primary/10' };
};

function AutoScrollRow({ items }: { items: any[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const interval = setInterval(() => {
      if (scrollRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
        if (scrollLeft + clientWidth >= scrollWidth - 20) scrollRef.current.scrollTo({ left: 0, behavior: 'smooth' });
        else scrollRef.current.scrollBy({ left: 180, behavior: 'smooth' });
      }
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative">
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-10 bg-gradient-to-r from-background to-transparent z-10 hidden sm:block" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-background to-transparent z-10 hidden sm:block" />
      <div ref={scrollRef} className="flex gap-3 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x">
        {items.map((item) => (
          <div key={item.id} className="w-[150px] sm:w-[170px] shrink-0 snap-start"><ListingCard listing={item} /></div>
        ))}
      </div>
    </div>
  );
}

export default function MarketplacePage() {
  const router = useRouter();
  const [hotDeals, setHotDeals] = useState<any[]>([]);
  const [newArrivals, setNewArrivals] = useState<any[]>([]);
  const [trendingListings, setTrendingListings] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [topRatedStores, setTopRatedStores] = useState<any[]>([]);
  const [verifiedSellers, setVerifiedSellers] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchGlobalData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) { router.push('/login'); setLoading(false); return; }

      const { data: profile } = await supabase
        .from('users')
        .select('id, name, role, verification_level, seller_profiles(business_name)')
        .eq('id', user.id)
        .single();
        
      if (profile) setUserProfile(profile);

      const [bannerRes, catRes, sellerRes, trendingRes, dealsRes, newRes] = await Promise.all([
        supabase.from('banners').select('*').eq('active', true).order('created_at', { ascending: false }),
        supabase.from('categories').select('*').eq('active', true).order('sort_order'),
        supabase.from('users').select(`id, name, store_slug, seller_code, verification_level, seller_profiles(business_name, logo_url, based_city)`).eq('verification_level', 'verified').in('role', ['seller', 'admin']).limit(6),
        supabase.from('listings').select(`*, users(name, verification_level, seller_profiles(business_name))`).eq('status', 'active').order('views', { ascending: false }).limit(6),
        supabase.from('listings').select(`*, users(name, verification_level, seller_profiles(business_name))`).eq('status', 'active').eq('price_negotiable', true).limit(6),
        supabase.from('listings').select(`*, users(name, verification_level, seller_profiles(business_name))`).eq('status', 'active').order('created_at', { ascending: false }).limit(6)
      ]);
      
      if (bannerRes.data) setBanners(bannerRes.data);
      if (catRes.data) setCategories(catRes.data);
      if (sellerRes.data) setVerifiedSellers(sellerRes.data);
      if (trendingRes.data) setTrendingListings(trendingRes.data);
      if (dealsRes.data) setHotDeals(dealsRes.data);
      if (newRes.data) setNewArrivals(newRes.data);
      
      setLoading(false);
    }
    fetchGlobalData();
  }, [router]);

  const greetingName = userProfile?.role === 'seller' || userProfile?.role === 'admin' ? (userProfile?.seller_profiles?.business_name || userProfile?.name || 'Seller') : (userProfile?.name || 'Shopper');

  if (loading && !userProfile) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background pb-32 transition-colors duration-300">
      <MarketplaceTabs />
      
      {/* PREMIUM GREEN HEADER */}
      <div className="relative bg-gradient-to-br from-primary via-primary/90 to-emerald-950 pt-10 pb-20 px-5 rounded-b-[2rem] shadow-sm overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay pointer-events-none" />
        <div className="absolute top-[-50%] right-[-10%] w-64 h-64 bg-white/10 blur-[80px] rounded-full pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between max-w-lg mx-auto">
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              Hi, {greetingName} <span className="text-2xl">👋</span>
            </h1>
            <p className="text-sm text-white/80 mt-1 font-medium">What are you shopping for?</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/buyer/account" className="p-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-all backdrop-blur-md shadow-sm">
              <Settings className="h-5 w-5" />
            </Link>
            <Link href="/buyer/notifications" className="relative p-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-all backdrop-blur-md shadow-sm">
              <Bell className="h-5 w-5" />
              <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-red-500 border-2 border-emerald-600"></span>
            </Link>
          </div>
        </div>
      </div>

      {/* DUMMY SEARCH BAR (NAVIGATES TO /search) */}
      <div className="relative z-20 px-5 -mt-8 mb-6 max-w-lg mx-auto">
        <Link href="/search" className="flex items-center w-full h-14 rounded-2xl bg-card px-4 shadow-xl border border-border hover:bg-secondary/50 transition-colors cursor-pointer">
          <Search className="h-5 w-5 text-muted-foreground mr-3" />
          <span className="text-muted-foreground text-sm font-medium">Search products, stores, or categories...</span>
        </Link>
      </div>

      <div className="px-5 max-w-lg mx-auto">
        <div className="space-y-10">
          
          {/* DYNAMIC ADMIN BANNERS */}
          {banners.length > 0 && (
            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {banners.map((banner) => (
                <Link 
                  key={banner.id} 
                  href={banner.cta_url || '/marketplace'} 
                  className="group relative flex h-[140px] w-[95%] sm:w-full shrink-0 snap-center overflow-hidden rounded-2xl bg-card border border-border shadow-sm"
                >
                  {banner.image_url && (
                    <Image src={banner.image_url} alt={banner.headline} fill className="object-cover opacity-90 group-hover:scale-105 transition-transform duration-700" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent" />
                  <div className="relative z-10 flex flex-col justify-center p-5 w-[85%]">
                    <h2 className="text-xl font-black text-white leading-tight drop-shadow-md">{banner.headline}</h2>
                    {banner.subtext && <p className="mt-1 text-xs text-zinc-200 line-clamp-2 font-medium">{banner.subtext}</p>}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* CATEGORIES */}
          {categories.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-foreground mb-3 tracking-tight">Browse Categories</h2>
              <div className="grid grid-cols-4 gap-3">
                {categories.map((cat) => {
                  const { icon: Icon, color, bg } = getCategoryStyle(cat.name);
                  return (
                    <Link key={cat.id} href={`/search?category=${cat.name}`} className="flex flex-col items-center gap-1.5 group">
                      <div className={cn("flex h-14 w-14 items-center justify-center rounded-xl transition-all bg-card border border-border group-hover:border-primary/30 shadow-sm", bg)}>
                        <Icon className={cn("h-6 w-6", color)} strokeWidth={2.5} />
                      </div>
                      <span className="text-[10px] font-bold text-center truncate w-full px-1 text-foreground group-hover:text-primary transition-colors">{cat.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* HOT DEALS */}
          {hotDeals.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2 tracking-tight"><Zap className="h-5 w-5 text-red-500" /> Hot Deals</h2>
              </div>
              <AutoScrollRow items={hotDeals} />
            </div>
          )}

          {/* NEW ARRIVALS */}
          {newArrivals.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2 tracking-tight"><Sparkles className="h-5 w-5 text-amber-500" /> New Arrivals</h2>
              </div>
              <AutoScrollRow items={newArrivals} />
            </div>
          )}

          {/* TRENDING NOW */}
          {trendingListings.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2 tracking-tight"><TrendingUp className="h-5 w-5 text-orange-500" /> Trending Now</h2>
              </div>
              <AutoScrollRow items={trendingListings} />
            </div>
          )}

          {/* VERIFIED SELLERS */}
          {verifiedSellers.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2 tracking-tight">
                  <CheckCircle2 className="h-5 w-5 text-primary" /> Verified Sellers
                </h2>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {verifiedSellers.map((seller) => {
                  const storeName = seller.seller_profiles?.business_name || seller.name || 'Verified Store';
                  const storeLogo = seller.seller_profiles?.logo_url;
                  const storeSlug = seller.store_slug || seller.seller_code;
                  return (
                    <Link key={seller.id} href={`/store/${storeSlug}`} className="w-[110px] shrink-0 flex flex-col items-center justify-center rounded-xl bg-card border border-border p-3 text-center hover:border-primary/30 hover:shadow-md transition-all shadow-sm">
                      <div className="relative mb-2 h-14 w-14 overflow-hidden rounded-full bg-secondary flex items-center justify-center border border-primary/20">
                        {storeLogo ? <Image src={storeLogo} alt={storeName} fill className="object-cover" /> : <Store className="h-5 w-5 text-muted-foreground" />}
                      </div>
                      <div className="flex items-center justify-center gap-1 w-full mb-1">
                        <h3 className="font-bold text-foreground text-[11px] truncate max-w-[80px]">{storeName}</h3>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}