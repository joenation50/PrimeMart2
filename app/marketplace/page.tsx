'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { ListingCard, SkeletonGrid } from '@/features/marketplace/grid';
import { 
  ArrowRight, BookOpen, Briefcase, Car, CheckCircle2, ChevronRight, HeartPulse, 
  Home, Laptop, Loader2, MapPin, MessageCircle, Search, Shirt, ShoppingBag, 
  Smartphone, Sparkles, Soup, Store, Tag, TrendingUp, Truck, Users, Wrench, Zap 
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

// --- Category Icon Helper ---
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
  if (normalized.includes('health')) return { icon: HeartPulse, color: 'text-red-500', bg: 'bg-red-500/10' };
  if (normalized.includes('tutorial')) return { icon: BookOpen, color: 'text-purple-500', bg: 'bg-purple-500/10' };
  if (normalized.includes('repair')) return { icon: Wrench, color: 'text-cyan-500', bg: 'bg-cyan-500/10' };
  return { icon: Tag, color: 'text-primary', bg: 'bg-primary/10' };
};

// --- Auto Scrolling Carousel ---
function AutoScrollRow({ items }: { items: any[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!scrollRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      // Auto-scroll, reset to beginning if at the end
      scrollRef.current.scrollTo({ 
        left: scrollLeft + (scrollLeft + clientWidth >= scrollWidth - 24 ? -scrollLeft : 280), 
        behavior: 'smooth' 
      });
    }, 5000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div ref={scrollRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => (
        <div key={item.id} className="w-[170px] shrink-0 snap-start sm:w-[200px] lg:w-[220px]">
          <ListingCard listing={item} showFavorite />
        </div>
      ))}
    </div>
  );
}

// --- Section Header Component ---
function SectionHeader({ eyebrow, title, href, icon: Icon = Sparkles }: { eyebrow?: string; title: string; href?: string; icon?: any }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>}
        <h2 className="flex items-center gap-2 text-xl font-black tracking-tight sm:text-2xl">
          <Icon className="h-5 w-5 text-primary" />{title}
        </h2>
      </div>
      {href && (
        <Link href={href} className="group flex shrink-0 items-center gap-1 text-xs font-bold text-muted-foreground transition hover:text-primary">
          View all <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

// --- Main Page Component ---
export default function MarketplacePage() {
  const router = useRouter();
  
  // Data State
  const [hotDeals, setHotDeals] = useState<any[]>([]);
  const [newArrivals, setNewArrivals] = useState<any[]>([]);
  const [trendingListings, setTrendingListings] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [verifiedSellers, setVerifiedSellers] = useState<any[]>([]);
  
  // UI State
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showAllCategories, setShowAllCategories] = useState(false);

  useEffect(() => {
    async function fetchGlobalData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) { 
        router.push('/login'); 
        setLoading(false); 
        return; 
      }

      // Fetch current user profile to customize greeting
      const { data: profile } = await supabase
        .from('users')
        .select('id, name, role, verification_level, seller_profiles(business_name)')
        .eq('id', user.id)
        .single();
        
      if (profile) setUserProfile(profile);

      // Fetch all marketplace data in parallel for max performance
      const [bannerRes, catRes, sellerRes, trendingRes, dealsRes, newRes] = await Promise.all([
        supabase.from('banners').select('*').eq('active', true).order('created_at', { ascending: false }),
        supabase.from('categories').select('*').eq('active', true).order('sort_order'),
        supabase.from('users').select('id, name, store_slug, seller_code, verification_level, seller_profiles(business_name, logo_url, based_city)').eq('verification_level', 'verified').in('role', ['seller', 'admin']).limit(8),
        supabase.from('listings').select('*, users(name, verification_level, seller_profiles(business_name, logo_url))').eq('status', 'active').order('views', { ascending: false }).limit(8),
        supabase.from('listings').select('*, users(name, verification_level, seller_profiles(business_name, logo_url))').eq('status', 'active').eq('price_negotiable', true).limit(8),
        supabase.from('listings').select('*, users(name, verification_level, seller_profiles(business_name, logo_url))').eq('status', 'active').order('created_at', { ascending: false }).limit(8),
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

  const greetingName = userProfile?.role === 'seller' || userProfile?.role === 'admin' 
    ? (userProfile?.seller_profiles?.business_name || userProfile?.name || 'Seller') 
    : (userProfile?.name || 'Shopper');

  const visibleCategories = useMemo(() => showAllCategories ? categories : categories.slice(0, 8), [categories, showAllCategories]);
  const leadBanner = banners[0];

  if (loading && !userProfile) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background pb-32 text-foreground transition-colors duration-300 md:pb-12">
      
      {/* NOTE: The MarketplaceTabs component has been completely removed as requested */}

      <div className="mx-auto max-w-[1480px] px-4 sm:px-6 lg:px-10">
        
        {/* HERO SECTION */}
        <section className="relative mt-6 overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary via-primary/95 to-emerald-950 px-5 py-8 text-white shadow-2xl shadow-primary/20 sm:px-8 sm:py-12 lg:px-14 lg:py-16">
          <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay pointer-events-none" />
          <div className="absolute -right-20 -top-28 h-80 w-80 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-lime-300/20 blur-3xl pointer-events-none" />
          
          <div className="relative z-10 grid items-end gap-9 lg:grid-cols-[1fr_0.82fr]">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/90 backdrop-blur">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime-300" /> Nigeria&apos;s trusted marketplace
              </div>
              <h1 className="max-w-3xl text-4xl font-black leading-[0.95] tracking-[-0.06em] sm:text-6xl lg:text-7xl">
                Hi {greetingName}, find your next <span className="font-serif italic font-medium text-lime-200">favourite.</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                Shop confidently from verified sellers, discover local gems, and connect directly when you&apos;re ready to make a deal.
              </p>
              <div className="mt-8 flex flex-wrap gap-2 text-[11px] font-bold text-white/90">
                <span className="rounded-full bg-white/10 px-3 py-2 backdrop-blur border border-white/10">12k+ active shoppers</span>
                <span className="rounded-full bg-white/10 px-3 py-2 backdrop-blur border border-white/10">Verified sellers</span>
                <span className="rounded-full bg-white/10 px-3 py-2 backdrop-blur border border-white/10">WhatsApp ready</span>
              </div>
            </div>
            
            {/* Desktop Hero Image Card */}
            <div className="relative hidden lg:block">
              <div className="absolute -left-8 bottom-5 z-10 flex items-center gap-3 rounded-2xl border border-white/20 bg-black/30 p-3 backdrop-blur-xl shadow-xl">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-emerald-950">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-white/60 uppercase tracking-wider">Marketplace standard</p>
                  <p className="text-sm font-bold">Verified & protected</p>
                </div>
              </div>
              <div className="ml-auto max-w-[340px] rotate-2 overflow-hidden rounded-3xl border border-white/20 bg-white/10 p-2 shadow-2xl backdrop-blur transition-transform hover:rotate-0 duration-500">
                <div className="relative aspect-[1.45] overflow-hidden rounded-2xl bg-emerald-950">
                  {leadBanner?.image_url ? (
                    <Image src={leadBanner.image_url} alt={leadBanner.headline || 'Featured products'} fill className="object-cover opacity-90" />
                  ) : (
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(255,255,255,.25),transparent_25%),linear-gradient(135deg,#0c3b2c,#18a86a)]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-lime-200">Curated for you</p>
                    <p className="mt-1 text-lg font-bold leading-tight">{leadBanner?.headline || 'Good products. Good people.'}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FLOATING SEARCH BAR */}
        <div className="relative z-20 mx-auto -mt-7 max-w-4xl">
          <Link href="/search" className="group flex h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 shadow-xl shadow-black/5 transition hover:-translate-y-0.5 hover:border-primary/40 sm:h-16 sm:px-6">
            <Search className="h-5 w-5 text-primary" />
            <span className="flex-1 text-sm font-medium text-muted-foreground">Search products, stores, or categories...</span>
            <span className="hidden rounded-lg bg-secondary px-3 py-1.5 text-[10px] font-bold text-muted-foreground sm:block">⌘ K</span>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" />
          </Link>
        </div>

        {/* QUICK STATS */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['12k+', 'active shoppers', Users], 
            ['342+', 'verified sellers', CheckCircle2], 
            ['4.9/5', 'average trust score', HeartPulse], 
            ['24/7', 'direct messaging', MessageCircle]
          ].map(([value, label, Icon]: any) => (
            <div key={label} className="rounded-2xl border border-border bg-card/60 p-4 transition hover:bg-card shadow-sm">
              <Icon className="mb-3 h-4 w-4 text-primary" />
              <p className="text-xl font-black tracking-tight">{value}</p>
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>

        {/* CATEGORIES */}
        <section className="mt-14">
          <SectionHeader eyebrow="Explore" title="Shop by category" icon={ShoppingBag} />
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-8">
            {visibleCategories.map((cat) => { 
              const { icon: Icon, color, bg } = getCategoryStyle(cat.name); 
              return (
                <Link key={cat.id} href={`/search?category=${cat.name}`} className="group rounded-2xl border border-transparent p-2 text-center transition hover:-translate-y-1 hover:border-border hover:bg-card">
                  <div className={cn('mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-card shadow-sm transition group-hover:scale-105 group-hover:shadow-md', bg)}>
                    <Icon className={cn('h-6 w-6', color)} />
                  </div>
                  <span className="mt-2 block truncate text-[10px] font-bold text-muted-foreground transition group-hover:text-foreground">{cat.name}</span>
                </Link>
              ); 
            })}
          </div>
          {categories.length > 8 && (
            <button onClick={() => setShowAllCategories((value) => !value)} className="mx-auto mt-6 flex items-center gap-1 text-xs font-bold text-primary hover:underline">
              {showAllCategories ? 'Show less' : 'View all categories'}
              <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', showAllCategories && 'rotate-90')} />
            </button>
          )}
        </section>

        {/* SECONDARY BANNERS */}
        {banners.length > 1 && (
          <section className="mt-12 grid gap-4 md:grid-cols-2">
            {banners.slice(1, 3).map((banner) => (
              <Link key={banner.id} href={banner.cta_url || '/marketplace'} className="group relative min-h-[150px] overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent z-10" />
                {banner.image_url && <Image src={banner.image_url} alt={banner.headline || 'PrimeMart offer'} fill className="object-cover transition duration-700 group-hover:scale-105" />}
                <div className="relative z-20 max-w-sm text-white">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-lime-300">PrimeMart pick</p>
                  <h3 className="text-xl font-black leading-tight">{banner.headline}</h3>
                  {banner.subtext && <p className="mt-2 line-clamp-2 text-xs text-white/80">{banner.subtext}</p>}
                </div>
              </Link>
            ))}
          </section>
        )}

        {/* HOT DEALS */}
        <section className="mt-14">
          <SectionHeader eyebrow="Move fast" title="Hot deals worth opening" href="/search?sort=price_asc" icon={Zap} />
          {hotDeals.length ? <AutoScrollRow items={hotDeals} /> : <SkeletonGrid count={4} />}
        </section>

        {/* NEW ARRIVALS */}
        <section className="mt-14">
          <SectionHeader eyebrow="Just arrived" title="New on PrimeMart" href="/search?sort=newest" icon={Sparkles} />
          {newArrivals.length ? <AutoScrollRow items={newArrivals} /> : <SkeletonGrid count={4} />}
        </section>

        {/* TRENDING NOW */}
        <section className="mt-14 rounded-[2rem] border border-border bg-secondary/30 p-5 sm:p-8">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">The community pulse</p>
              <h2 className="flex items-center gap-2 text-xl font-black sm:text-2xl">
                <TrendingUp className="h-5 w-5 text-primary" />Trending right now
              </h2>
            </div>
            <Link href="/buzz" className="flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-primary transition-colors">
              Open Buzz <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {trendingListings.length ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {trendingListings.slice(0, 4).map((listing) => <ListingCard key={listing.id} listing={listing} showFavorite />)}
            </div>
          ) : <SkeletonGrid count={4} />}
        </section>

        {/* VERIFIED SELLERS */}
        {verifiedSellers.length > 0 && (
          <section className="mt-14">
            <SectionHeader eyebrow="Meet the network" title="Verified sellers near you" href="/verified-sellers" icon={Store} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {verifiedSellers.slice(0, 4).map((seller) => { 
                const name = seller.seller_profiles?.business_name || seller.name || 'Verified Store'; 
                const slug = seller.store_slug || seller.seller_code; 
                return (
                  <Link key={seller.id} href={`/store/${slug}`} className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg shadow-sm">
                    <div className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-secondary">
                      {seller.seller_profiles?.logo_url ? <Image src={seller.seller_profiles.logo_url} alt={name} fill className="object-cover" /> : <Store className="h-5 w-5 text-muted-foreground" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <p className="truncate text-sm font-bold group-hover:text-primary transition-colors">{name}</p>
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <MapPin className="h-3 w-3" />{seller.seller_profiles?.based_city || 'Nigeria'} 
                        <span className="text-border mx-1">•</span> Trusted
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" />
                  </Link>
                ); 
              })}
            </div>
          </section>
        )}

        {/* SELLER CTA */}
        <section className="relative mt-16 overflow-hidden rounded-[2rem] border border-primary/20 bg-primary/10 px-6 py-10 sm:px-10">
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Sell smarter</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Put your best products in front of serious buyers.</h2>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">Create a storefront, talk directly to customers, and grow with tools made for Nigerian sellers.</p>
            </div>
            <Link href="/seller/listings/new" className="group flex shrink-0 items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:scale-[1.03]">
              Add a listing <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </Link>
          </div>
        </section>

      </div>
    </div>
  );
}