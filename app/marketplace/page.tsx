'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { ListingCard, ListingGrid, SkeletonGrid } from '@/features/marketplace/grid';
import useEmblaCarousel from 'embla-carousel-react';
import { 
  Search, Bell, Settings, AlertCircle, Package,
  Shirt, Smartphone, Home, Wrench, Car, Tag, CheckCircle2, Store,
  Soup, Flower2, Truck, HeartPulse, BookOpen, Laptop, ArrowRight, Sparkles, TrendingUp, X, SlidersHorizontal,
  Flame, Briefcase, Send, Image as ImageIcon, MessageSquare, Loader2, Plus, ShieldCheck, Zap, ThumbsUp
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format';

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

const GIG_CATEGORIES = [
  { name: 'Repairs', icon: Wrench, color: 'text-blue-500' },
  { name: 'Design', icon: Sparkles, color: 'text-purple-500' },
  { name: 'Tailoring', icon: Shirt, color: 'text-pink-500' },
  { name: 'Tech', icon: Laptop, color: 'text-teal-500' },
  { name: 'Events', icon: Flame, color: 'text-orange-500' },
  { name: 'Tutoring', icon: BookOpen, color: 'text-yellow-500' },
];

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
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-background to-transparent z-10 hidden sm:block" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background to-transparent z-10 hidden sm:block" />
      <div ref={scrollRef} className="flex gap-3 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x">
        {items.map((item) => (
          <div key={item.id} className="w-[150px] sm:w-[180px] shrink-0 snap-start"><ListingCard listing={item} /></div>
        ))}
      </div>
    </div>
  );
}

export default function MarketplacePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(0);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setActiveTab(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on('select', onSelect);
  }, [emblaApi, onSelect]);

  const scrollToTab = (index: number) => {
    if (emblaApi) emblaApi.scrollTo(index);
  };

  const [allListings, setAllListings] = useState<any[]>([]);
  const [hotDeals, setHotDeals] = useState<any[]>([]);
  const [newArrivals, setNewArrivals] = useState<any[]>([]);
  const [trendingListings, setTrendingListings] = useState<any[]>([]);
  const [searchedSellers, setSearchedSellers] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [topRatedStores, setTopRatedStores] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [buzzPosts, setBuzzPosts] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [buzzLoading, setBuzzLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Buzz FAB & Modal States
  const [showPostModal, setShowPostModal] = useState(false);
  const [buzzContent, setBuzzContent] = useState('');
  const [buzzImage, setBuzzImage] = useState<File | null>(null);
  const [buzzPreview, setBuzzPreview] = useState<string | null>(null);
  const [postingBuzz, setPostingBuzz] = useState(false);

  useEffect(() => {
    async function fetchGlobalData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) { router.push('/login'); setLoading(false); return; }

      const { data: profile } = await supabase
        .from('users')
        .select('id, name, role, verification_level, avatar_url, seller_profiles(business_name, logo_url)')
        .eq('id', user.id)
        .single();
        
      if (profile) setUserProfile(profile);

      const [bannerRes, catRes, topRatedRes, dealsRes, newRes, trendingRes] = await Promise.all([
        supabase.from('banners').select('*').eq('active', true).order('created_at', { ascending: false }),
        supabase.from('categories').select('*').eq('active', true).order('sort_order'),
        supabase.from('users').select(`id, name, store_slug, seller_code, rating_avg, verification_level, seller_profiles(business_name, logo_url)`).eq('role', 'seller').order('rating_avg', { ascending: false }).limit(6),
        // Hot Deals = Negotiable items
        supabase.from('listings').select(`*, users(name, verification_level, seller_profiles(business_name))`).eq('status', 'active').eq('price_negotiable', true).limit(6),
        // New Arrivals
        supabase.from('listings').select(`*, users(name, verification_level, seller_profiles(business_name))`).eq('status', 'active').order('created_at', { ascending: false }).limit(6),
        // Trending (Most Views)
        supabase.from('listings').select(`*, users(name, verification_level, seller_profiles(business_name))`).eq('status', 'active').order('views', { ascending: false }).limit(6)
      ]);
      
      if (bannerRes.data) setBanners(bannerRes.data);
      if (catRes.data) setCategories(catRes.data);
      if (topRatedRes.data) setTopRatedStores(topRatedRes.data);
      if (dealsRes.data) setHotDeals(dealsRes.data);
      if (newRes.data) setNewArrivals(newRes.data);
      if (trendingRes.data) setTrendingListings(trendingRes.data);
    }
    fetchGlobalData();

    // BULLETPROOF BUZZ FETCH
    async function fetchBuzz() {
      const supabase = createBrowserSupabase();
      
      const { data: postsData } = await supabase
        .from('buzz_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);

      if (postsData && postsData.length > 0) {
        const userIds = [...new Set(postsData.map(p => p.user_id))];
        const { data: usersData } = await supabase
          .from('users')
          .select('id, name, verification_level, avatar_url, seller_profiles(business_name, logo_url)')
          .in('id', userIds);

        const merged = postsData.map(post => {
          const author = usersData?.find(u => u.id === post.user_id);
          return { ...post, author };
        });

        setBuzzPosts(merged);
      } else {
        setBuzzPosts([]);
      }
      setBuzzLoading(false);
    }
    fetchBuzz();
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => { performSearch(); }, 600);
    return () => clearTimeout(timer);
  }, [searchQuery, minPrice, maxPrice, activeCategory]);

  async function performSearch() {
    setLoading(true);
    setErrorMsg('');
    const supabase = createBrowserSupabase();
    
    const isSearching = searchQuery.trim() !== '' || minPrice !== '' || maxPrice !== '' || activeCategory !== 'All';
    setHasSearched(isSearching);

    try {
      let sellerIds: string[] = [];
      const rawTerm = searchQuery.trim();

      if (rawTerm) {
        const term = `%${rawTerm}%`;
        const { data: profiles } = await supabase.from('seller_profiles').select('user_id').ilike('business_name', term);
        const { data: users } = await supabase.from('users').select('id').in('role', ['seller', 'admin']).ilike('name', term);
        sellerIds = Array.from(new Set([...(profiles?.map(p => p.user_id) || []), ...(users?.map(u => u.id) || [])]));

        if (sellerIds.length > 0) {
          const { data: sellersData } = await supabase.from('users').select(`id, name, store_slug, seller_code, verification_level, seller_profiles(business_name, logo_url, based_city)`).in('id', sellerIds);
          setSearchedSellers(sellersData || []);
        } else { setSearchedSellers([]); }
      } else { setSearchedSellers([]); }

      let query = supabase.from('listings').select(`*, users(name, verification_level, store_slug), seller_profiles!listings_seller_profile_fkey(business_name, logo_url)`).eq('status', 'active');

      if (rawTerm) {
        const term = `%${rawTerm}%`;
        let orCondition = `title.ilike.${term},category.ilike.${term},description.ilike.${term}`;
        if (sellerIds.length > 0) orCondition += `,seller_id.in.(${sellerIds.join(',')})`;
        query = query.or(orCondition);
      }

      if (minPrice && !isNaN(Number(minPrice))) query = query.gte('price', Number(minPrice));
      if (maxPrice && !isNaN(Number(maxPrice))) query = query.lte('price', Number(maxPrice));
      if (activeCategory !== 'All') query = query.ilike('category', activeCategory);

      query = query.order('created_at', { ascending: false });

      const { data: listingsData, error: listingsError } = await query;
      if (listingsError) throw new Error(listingsError.message);
      setAllListings(listingsData || []);

    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to fetch items.');
    } finally {
      setLoading(false);
    }
  }

  async function handlePostBuzz(e: React.FormEvent) {
    e.preventDefault();
    if ((!buzzContent.trim() && !buzzImage) || !userProfile) return;

    setPostingBuzz(true);
    const supabase = createBrowserSupabase();
    
    try {
      let uploadedImageUrl = null;
      if (buzzImage) {
        const formData = new FormData();
        formData.append('file', buzzImage);
        formData.append('upload_preset', 'primemart_preset');
        const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
        const data = await res.json();
        if (data.secure_url) uploadedImageUrl = data.secure_url;
      }

      const { data: insertedPost, error } = await supabase.from('buzz_posts').insert({
        user_id: userProfile.id,
        content: buzzContent.trim(),
        image_url: uploadedImageUrl,
        repost_of: null 
      }).select('*').single();

      if (error) {
        alert("Failed to post: " + error.message);
      } else if (insertedPost) {
        const newPost = { ...insertedPost, author: userProfile };
        setBuzzPosts([newPost, ...buzzPosts]);
        setBuzzContent('');
        setBuzzImage(null);
        setBuzzPreview(null);
        setShowPostModal(false);
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setPostingBuzz(false);
    }
  }

  function clearFilters() {
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setActiveCategory('All');
  }

  const gigsListings = allListings.filter(l => l.category?.toLowerCase() === 'services' || l.category?.toLowerCase() === 'gigs');
  const shopListings = allListings.filter(l => l.category?.toLowerCase() !== 'services' && l.category?.toLowerCase() !== 'gigs');

  if (loading && !userProfile) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col h-screen overflow-hidden">
      
      {/* COMPRESSED STICKY TABS */}
      <div className="shrink-0 z-50 w-full px-4 pt-3 pb-2 bg-background/95 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-xl mx-auto flex bg-secondary/50 border border-border shadow-sm rounded-xl p-1">
          {[
            { label: 'SHOP', icon: Package },
            { label: 'GIGS', icon: Briefcase },
            { label: 'BUZZ', icon: Flame }
          ].map((tab, idx) => (
            <button
              key={idx}
              onClick={() => scrollToTab(idx)}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg transition-all",
                activeTab === idx ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon className="h-4 w-4" />
              <span className="text-[9px] font-black uppercase tracking-widest">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* MAIN CAROUSEL */}
      <div className="flex-1 overflow-hidden" ref={emblaRef}>
        <div className="flex h-full">
          
          {/* TAB 1: SHOP */}
          <div className="flex-[0_0_100%] min-w-0 h-full overflow-y-auto pb-24">
            
            {/* HERO SECTION */}
            <div className="bg-gradient-to-br from-primary via-primary/90 to-emerald-950 pt-6 pb-12 px-5 rounded-b-[2rem] shadow-sm relative overflow-hidden">
              <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay pointer-events-none" />
              <div className="relative z-10 max-w-xl mx-auto">
                <h1 className="text-2xl font-black text-white tracking-tight mb-1">Hi, {userProfile?.name || 'Shopper'} 👋</h1>
                <p className="text-xs text-white/80 font-medium mb-6">What are you shopping for?</p>
                
                <div className="relative flex items-center w-full h-12 rounded-xl bg-white shadow-xl overflow-hidden mb-3">
                  <Search className="absolute left-4 h-4 w-4 text-zinc-400" />
                  <input type="text" placeholder="Search products or stores..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setActiveCategory('All'); }} className="w-full h-full bg-transparent pl-10 pr-10 text-zinc-900 placeholder:text-zinc-400 focus:outline-none text-sm font-medium" />
                  {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-3 p-1 rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200"><X className="h-3 w-3" /></button>}
                </div>
                <div className="flex gap-2 mb-4">
                  <input type="number" placeholder="Min ₦" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="w-full rounded-lg bg-white/20 backdrop-blur-md px-3 py-2 text-xs text-white placeholder:text-white/70 outline-none" />
                  <input type="number" placeholder="Max ₦" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="w-full rounded-lg bg-white/20 backdrop-blur-md px-3 py-2 text-xs text-white placeholder:text-white/70 outline-none" />
                  <button onClick={performSearch} className="shrink-0 flex items-center justify-center h-[34px] w-[34px] rounded-lg bg-black text-white hover:bg-zinc-800"><SlidersHorizontal className="h-4 w-4" /></button>
                </div>

                {/* TRUST BADGES */}
                <div className="flex items-center justify-between text-[10px] font-bold text-white/80 px-2">
                  <span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-green-400" /> Verified Sellers</span>
                  <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-yellow-400" /> Fast WhatsApp Chat</span>
                  <span className="flex items-center gap-1"><ThumbsUp className="h-3 w-3 text-blue-400" /> Secure Deals</span>
                </div>
              </div>
            </div>

            <div className="px-4 -mt-6 max-w-xl mx-auto space-y-8 pb-10">
              {errorMsg && <div className="flex items-center gap-2 rounded-xl bg-red-500/10 p-3 text-red-500 text-xs"><AlertCircle className="h-4 w-4 shrink-0" />{errorMsg}</div>}
              
              {hasSearched ? (
                <div className="space-y-6 pt-4">
                  <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Results for "{searchQuery}"</h2><button onClick={clearFilters} className="text-xs font-bold text-muted-foreground bg-secondary px-3 py-1.5 rounded-lg">Clear</button></div>
                  {loading ? <SkeletonGrid count={4} /> : shopListings.length === 0 ? (
                    <div className="text-center py-20 text-muted-foreground"><Search className="h-10 w-10 mx-auto mb-4 opacity-50" /><p className="text-sm">No products found.</p></div>
                  ) : <ListingGrid listings={shopListings} />}
                </div>
              ) : (
                <>
                  {/* BANNERS */}
                  {banners.length > 0 && (
                    <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none]">
                      {banners.map((banner) => (
                        <Link key={banner.id} href={banner.cta_url || '/marketplace'} className="group relative flex h-[120px] w-[95%] sm:w-full shrink-0 snap-center overflow-hidden rounded-2xl bg-card border border-border shadow-sm">
                          {banner.image_url && <Image src={banner.image_url} alt={banner.headline} fill className="object-cover opacity-90" />}
                          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent" />
                          <div className="relative z-10 flex flex-col justify-center p-4 sm:p-5 w-[85%]">
                            <h2 className="text-lg font-black text-white leading-tight">{banner.headline}</h2>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* CATEGORIES */}
                  {categories.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3"><h2 className="text-base font-bold text-foreground">Browse Categories</h2></div>
                      <div className="grid grid-cols-4 gap-3">
                        {categories.map((cat) => {
                          const { icon: Icon, color, bg } = getCategoryStyle(cat.name);
                          return (
                            <button key={cat.id} onClick={() => { setActiveCategory(cat.name); scrollToTab(0); }} className="flex flex-col items-center gap-1.5">
                              <div className={cn("flex h-14 w-14 items-center justify-center rounded-xl bg-card border border-border shadow-sm", bg)}><Icon className={cn("h-6 w-6", color)} strokeWidth={2.5} /></div>
                              <span className="text-[10px] font-bold text-center truncate w-full text-foreground">{cat.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* HOT DEALS (Negotiable Items) */}
                  {hotDeals.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3"><h2 className="text-base font-bold text-foreground flex items-center gap-1.5"><Zap className="h-4 w-4 text-red-500" /> Hot Deals (Negotiable)</h2></div>
                      <AutoScrollRow items={hotDeals} />
                    </div>
                  )}

                  {/* NEW ARRIVALS */}
                  {newArrivals.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3"><h2 className="text-base font-bold text-foreground flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-amber-500" /> New Arrivals</h2></div>
                      <AutoScrollRow items={newArrivals} />
                    </div>
                  )}

                  {/* TRENDING */}
                  {trendingListings.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3"><h2 className="text-base font-bold text-foreground flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-orange-500" /> Trending Now</h2></div>
                      <AutoScrollRow items={trendingListings} />
                    </div>
                  )}

                  {/* TOP RATED STORES */}
                  {topRatedStores.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3"><h2 className="text-base font-bold text-foreground flex items-center gap-1.5"><ThumbsUp className="h-4 w-4 text-blue-500" /> Top Rated Stores</h2></div>
                      <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">
                        {topRatedStores.map((seller) => (
                          <Link key={seller.id} href={`/store/${seller.store_slug || seller.seller_code}`} className="w-[110px] shrink-0 flex flex-col items-center justify-center rounded-xl bg-card border border-border p-3 text-center shadow-sm">
                            <div className="relative mb-2 h-12 w-12 overflow-hidden rounded-full bg-secondary flex items-center justify-center border border-border">{seller.seller_profiles?.logo_url ? <Image src={seller.seller_profiles.logo_url} alt="Store" fill className="object-cover" /> : <Store className="h-5 w-5 text-muted-foreground" />}</div>
                            <h3 className="font-bold text-foreground text-[11px] truncate w-full">{seller.seller_profiles?.business_name || seller.name}</h3>
                            <p className="text-[9px] text-amber-500 font-bold mt-0.5">★ {seller.rating_avg?.toFixed(1) || '0.0'}</p>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* TAB 2: GIGS & SERVICES */}
          <div className="flex-[0_0_100%] min-w-0 h-full overflow-y-auto bg-[#09090b] pb-24">
            <div className="relative pt-8 pb-8 px-5 overflow-hidden border-b border-white/5">
              <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-teal-500/20 blur-[80px] rounded-full" />
              <div className="relative z-10 max-w-xl mx-auto">
                <div className="flex items-center gap-2 mb-1"><Briefcase className="h-5 w-5 text-teal-400" /><h1 className="text-2xl font-black text-white tracking-tight">Hire a Pro</h1></div>
                <p className="text-xs text-zinc-400 font-medium mb-6">Find trusted freelancers, artisans, and services.</p>
                
                <div className="relative flex items-center w-full h-12 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md overflow-hidden">
                  <Search className="absolute left-4 h-4 w-4 text-zinc-400" />
                  <input type="text" placeholder="Search for a service..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); }} className="w-full h-full bg-transparent pl-10 pr-4 text-white placeholder:text-zinc-500 focus:outline-none text-sm font-medium" />
                </div>
              </div>
            </div>

            <div className="px-4 max-w-xl mx-auto pt-6 space-y-8">
              
              {/* GIG CATEGORIES */}
              {!hasSearched && (
                <div>
                  <h2 className="text-sm font-bold text-white mb-3">Browse Services</h2>
                  <div className="grid grid-cols-3 gap-3">
                    {GIG_CATEGORIES.map((cat, idx) => (
                      <button key={idx} onClick={() => { setSearchQuery(cat.name); }} className="flex flex-col items-center justify-center p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                        <cat.icon className={cn("h-6 w-6 mb-2", cat.color)} />
                        <span className="text-[11px] font-bold text-white">{cat.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {loading ? <SkeletonGrid count={4} /> : gigsListings.length === 0 ? (
                 <div className="text-center py-20 text-zinc-500"><Briefcase className="h-10 w-10 mx-auto mb-3 opacity-20" /><p className="text-sm">No services found.</p></div>
              ) : <ListingGrid listings={gigsListings} />}
            </div>
          </div>

          {/* TAB 3: BUZZ FEED */}
          <div className="flex-[0_0_100%] min-w-0 h-full overflow-y-auto bg-background pb-24">
            <div className="pt-6 pb-4 px-4 max-w-xl mx-auto">
              <h1 className="text-2xl font-black text-foreground flex items-center gap-2 mb-1"><Flame className="h-5 w-5 text-orange-500" /> Local Buzz</h1>
              <p className="text-xs text-muted-foreground">See what's happening in your community.</p>
            </div>

            <div className="px-4 max-w-xl mx-auto pb-10">
              {buzzLoading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : buzzPosts.length === 0 ? (
                <div className="text-center py-20 text-muted-foreground"><Flame className="h-10 w-10 mx-auto mb-3 opacity-20" /><p className="text-sm">Nothing here yet. Start the buzz!</p></div>
              ) : (
                <div className="space-y-3">
                  {buzzPosts.map(post => {
                    const author = post.author || {};
                    const authorProfile = Array.isArray(author.seller_profiles) ? author.seller_profiles[0] : author.seller_profiles;
                    const displayName = authorProfile?.business_name || author.name || 'User';
                    const displayAvatar = authorProfile?.logo_url || author.avatar_url;

                    return (
                      <div key={post.id} className="bg-card border border-border rounded-xl p-4 shadow-sm hover:border-primary/30 transition-colors">
                        <div className="flex items-center justify-between mb-2">
                          <Link href={`/buzz/profile/${post.user_id}`} className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
                            <div className="relative h-9 w-9 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                              {displayAvatar ? <Image src={displayAvatar} alt="User" fill className="object-cover" /> : <span className="font-bold text-muted-foreground text-sm">{displayName?.charAt(0)}</span>}
                            </div>
                            <div>
                              <h3 className="font-bold text-foreground text-sm flex items-center gap-1">{displayName} {author.verification_level === 'verified' && <CheckCircle2 className="h-3 w-3 text-primary" />}</h3>
                              <p className="text-[9px] text-muted-foreground">{formatDate(post.created_at)}</p>
                            </div>
                          </Link>
                        </div>
                        
                        <p className="text-sm text-foreground whitespace-pre-wrap mb-2">{post.content}</p>
                        {post.image_url && <div className="relative w-full aspect-video rounded-lg overflow-hidden mb-2 border border-border"><Image src={post.image_url} alt="Buzz" fill className="object-cover" /></div>}
                        
                        <div className="flex items-center gap-3 border-t border-border pt-2 mt-2">
                          <Link href={`/buzz/${post.id}`} className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-primary transition-colors">
                            <MessageSquare className="h-3.5 w-3.5" /> View Post & Comments
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* FLOATING PLUS BUTTON FOR BUZZ */}
            <button 
              onClick={() => setShowPostModal(true)}
              className="fixed bottom-24 right-5 w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-transform z-50 border-4 border-background"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

        </div>
      </div>

      {/* BUZZ POSTING MODAL */}
      {showPostModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-card border border-border rounded-3xl p-5 shadow-2xl relative">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-black">Create Buzz</h2>
              <button onClick={() => setShowPostModal(false)} className="p-1.5 rounded-full bg-secondary hover:bg-secondary/80"><X className="h-5 w-5" /></button>
            </div>
            
            <form onSubmit={handlePostBuzz} className="flex flex-col gap-3">
              <textarea 
                value={buzzContent} 
                onChange={(e) => setBuzzContent(e.target.value)} 
                placeholder="Share an update, ask a question, or post a restock alert..." 
                className="w-full bg-background border border-border rounded-xl p-3 resize-none outline-none text-foreground placeholder:text-muted-foreground min-h-[120px] text-sm" 
                autoFocus
              />
              
              {buzzPreview && (
                <div className="relative w-full h-32 rounded-xl overflow-hidden border border-border">
                  <Image src={buzzPreview} alt="Preview" fill className="object-cover" />
                  <button type="button" onClick={() => { setBuzzImage(null); setBuzzPreview(null); }} className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full"><X className="h-4 w-4" /></button>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <label className="cursor-pointer flex items-center gap-2 text-sm font-bold text-primary bg-primary/10 px-4 py-2 rounded-xl hover:bg-primary/20 transition-colors">
                  <ImageIcon className="h-4 w-4" /> Add Image
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setBuzzImage(f); setBuzzPreview(URL.createObjectURL(f)); } }} />
                </label>
                
                <button type="submit" disabled={postingBuzz || (!buzzContent.trim() && !buzzImage)} className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50">
                  {postingBuzz ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}