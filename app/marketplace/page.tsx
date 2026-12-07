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
  Flame, Briefcase, Send, Image as ImageIcon, Heart, MessageSquare, Repeat2, Share2, Loader2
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
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-12 bg-gradient-to-r from-background to-transparent z-10 hidden sm:block" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-background to-transparent z-10 hidden sm:block" />
      <div ref={scrollRef} className="flex gap-4 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x">
        {items.map((item) => (
          <div key={item.id} className="w-[160px] sm:w-[190px] shrink-0 snap-start"><ListingCard listing={item} /></div>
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

  const [listings, setListings] = useState<any[]>([]);
  const [trendingListings, setTrendingListings] = useState<any[]>([]);
  const [searchedSellers, setSearchedSellers] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [verifiedSellers, setVerifiedSellers] = useState<any[]>([]);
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
        .select('id, name, role, verification_level, seller_profiles(business_name, logo_url)')
        .eq('id', user.id)
        .single();
        
      if (profile) setUserProfile(profile);

      const [catRes, sellerRes, trendingRes] = await Promise.all([
        supabase.from('categories').select('*').eq('active', true).order('sort_order'),
        supabase.from('users').select(`id, name, store_slug, seller_code, verification_level, seller_profiles(business_name, logo_url, based_city)`).eq('verification_level', 'verified').in('role', ['seller', 'admin']).limit(6),
        supabase.from('listings').select(`*, users(name, verification_level, seller_profiles(business_name))`).eq('status', 'active').order('views', { ascending: false }).limit(4)
      ]);
      
      if (catRes.data) setCategories(catRes.data);
      if (sellerRes.data) setVerifiedSellers(sellerRes.data);
      if (trendingRes.data) setTrendingListings(trendingRes.data);
    }
    fetchGlobalData();

    async function fetchBuzz() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase
        .from('buzz_posts')
        .select(`
          *,
          users(name, verification_level, seller_profiles(business_name, logo_url)),
          buzz_comments(count),
          original_post:repost_of(*, users(name, seller_profiles(business_name, logo_url)))
        `)
        .order('created_at', { ascending: false })
        .limit(20);
        
      setBuzzPosts(data || []);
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
      setListings(listingsData || []);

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
        const newPostWithUser = {
          ...insertedPost,
          users: {
            name: userProfile.name,
            verification_level: userProfile.verification_level,
            seller_profiles: userProfile.seller_profiles
          }
        };
        
        setBuzzPosts([newPostWithUser, ...buzzPosts]);
        setBuzzContent('');
        setBuzzImage(null);
        setBuzzPreview(null);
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

  const gigsListings = listings.filter(l => l.category?.toLowerCase() === 'services' || l.category?.toLowerCase() === 'gigs');
  const shopListings = listings.filter(l => l.category?.toLowerCase() !== 'services' && l.category?.toLowerCase() !== 'gigs');

  const groupedListings = shopListings.reduce((acc, listing) => {
    const cat = listing.category || 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(listing);
    return acc;
  }, {} as Record<string, any[]>);

  const recommended = shopListings.slice(0, 6);

  if (loading && !userProfile) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background pb-32 flex flex-col">
      
      {/* COMPRESSED GLASSMORPHIC TABS */}
      <div className="sticky top-0 z-50 w-full px-4 pt-4 pb-2 bg-background/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-2xl mx-auto">
          <div className="flex bg-card border border-border shadow-sm rounded-2xl p-1.5">
            {[
              { label: 'Shop', icon: Package },
              { label: 'Gigs', icon: Briefcase },
              { label: 'Buzz', icon: Flame }
            ].map((tab, idx) => (
              <button
                key={idx}
                onClick={() => scrollToTab(idx)}
                className={cn(
                  "flex-1 flex flex-col items-center justify-center gap-1 py-2 rounded-xl transition-all",
                  activeTab === idx ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                )}
              >
                <tab.icon className="h-5 w-5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden" ref={emblaRef}>
        <div className="flex h-full">
          
          {/* TAB 1: SHOP */}
          <div className="flex-[0_0_100%] min-w-0 overflow-y-auto">
            <div className="max-w-4xl mx-auto px-4 pt-6 pb-10 space-y-8">
              
              {/* COMPRESSED SEARCH BAR */}
              <div className="relative flex items-center w-full h-14 rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
                <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
                <input type="text" placeholder="Search products, services, or stores..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full h-full bg-transparent pl-12 pr-4 text-foreground placeholder:text-muted-foreground focus:outline-none text-sm font-medium" />
              </div>

              {errorMsg && <div className="flex items-center gap-2 rounded-xl bg-red-500/10 p-4 text-red-500"><AlertCircle className="h-5 w-5 shrink-0" /><p className="text-sm font-medium">{errorMsg}</p></div>}
              
              {hasSearched ? (
                <div className="space-y-8">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-foreground">Search Results</h2>
                    <button onClick={clearFilters} className="text-xs font-bold text-muted-foreground hover:text-foreground bg-secondary px-3 py-1.5 rounded-lg border border-border">Clear</button>
                  </div>
                  {loading ? <SkeletonGrid count={4} /> : shopListings.length === 0 ? (
                    <div className="text-center py-20 text-muted-foreground"><Search className="h-10 w-10 mx-auto mb-4 opacity-50" /><p>No products found.</p></div>
                  ) : <ListingGrid listings={shopListings} />}
                </div>
              ) : (
                <>
                  {categories.length > 0 && (
                    <div>
                      <h2 className="text-lg font-bold text-foreground mb-4">Categories</h2>
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                        {categories.map((cat) => {
                          const { icon: Icon, color, bg } = getCategoryStyle(cat.name);
                          return (
                            <button key={cat.id} onClick={() => { setActiveCategory(cat.name); scrollToTab(0); }} className="flex flex-col items-center justify-center p-3 rounded-2xl bg-card border border-border hover:border-primary/30 transition-colors">
                              <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl mb-2", bg)}><Icon className={cn("h-6 w-6", color)} strokeWidth={2.5} /></div>
                              <span className="text-[10px] font-bold text-center truncate w-full">{cat.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {trendingListings.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-bold text-foreground flex items-center gap-2"><TrendingUp className="h-5 w-5 text-orange-500" /> Trending</h2>
                      </div>
                      <AutoScrollRow items={trendingListings} />
                    </div>
                  )}

                  {recommended.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-bold text-foreground">Recommended</h2>
                        <button onClick={() => scrollToTab(0)} className="text-sm font-bold text-primary hover:underline">View All</button>
                      </div>
                      <AutoScrollRow items={recommended} />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* TAB 2: GIGS & SERVICES */}
          <div className="flex-[0_0_100%] min-w-0 overflow-y-auto bg-zinc-950">
            <div className="max-w-4xl mx-auto px-4 pt-8 pb-10 space-y-8">
              <div className="text-center">
                <div className="mx-auto w-14 h-14 bg-teal-500/10 rounded-2xl flex items-center justify-center mb-4"><Briefcase className="h-7 w-7 text-teal-400" /></div>
                <h2 className="text-2xl font-black text-white">Hire a Pro</h2>
                <p className="text-sm text-zinc-400 mt-2 max-w-xs mx-auto">Find trusted freelancers, artisans, and service providers near you.</p>
              </div>
              
              {loading ? <SkeletonGrid count={4} /> : gigsListings.length === 0 ? (
                 <div className="text-center py-20 text-zinc-500"><Briefcase className="h-12 w-12 mx-auto mb-3 opacity-20" /><p>No services listed yet.</p></div>
              ) : <ListingGrid listings={gigsListings} />}
            </div>
          </div>

          {/* TAB 3: BUZZ FEED */}
          <div className="flex-[0_0_100%] min-w-0 overflow-y-auto bg-background">
            <div className="max-w-2xl mx-auto px-4 pt-8 pb-10 space-y-6">
              
              {userProfile && (
                <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
                  <form onSubmit={handlePostBuzz} className="flex flex-col gap-3">
                    <textarea value={buzzContent} onChange={(e) => setBuzzContent(e.target.value)} placeholder="Share an update or ask a question..." className="w-full bg-transparent resize-none outline-none text-foreground placeholder:text-muted-foreground min-h-[60px] text-sm" />
                    {buzzPreview && <div className="relative w-full h-32 rounded-xl overflow-hidden border border-border"><Image src={buzzPreview} alt="Preview" fill className="object-cover" /><button type="button" onClick={() => { setBuzzImage(null); setBuzzPreview(null); }} className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full"><X className="h-4 w-4" /></button></div>}
                    <div className="flex items-center justify-between border-t border-border pt-3">
                      <label className="cursor-pointer p-2 rounded-full hover:bg-secondary text-primary"><ImageIcon className="h-5 w-5" /><input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setBuzzImage(f); setBuzzPreview(URL.createObjectURL(f)); } }} /></label>
                      <button type="submit" disabled={postingBuzz || (!buzzContent.trim() && !buzzImage)} className="flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">{postingBuzz ? <Sparkles className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Post</button>
                    </div>
                  </form>
                </div>
              )}
              
              {buzzLoading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : buzzPosts.length === 0 ? (
                <div className="text-center py-20 text-muted-foreground"><Flame className="h-12 w-12 mx-auto mb-3 opacity-20" /><p>Nothing here yet. Start the buzz!</p></div>
              ) : (
                <div className="space-y-4">
                  {buzzPosts.map(post => {
                    const pProfile = Array.isArray(post.users?.seller_profiles) ? post.users.seller_profiles[0] : post.users?.seller_profiles;
                    const isRepost = !!post.repost_of;
                    
                    const displayProfile = isRepost && post.original_post ? 
                      (Array.isArray(post.original_post.users?.seller_profiles) ? post.original_post.users.seller_profiles[0] : post.original_post.users?.seller_profiles) 
                      : pProfile;
                    const displayName = displayProfile?.business_name || (isRepost ? post.original_post?.users?.name : post.users?.name);
                    const displayContent = isRepost ? post.original_post?.content : post.content;
                    const displayImage = isRepost ? post.original_post?.image_url : post.image_url;
                    const displayDate = isRepost ? post.original_post?.created_at : post.created_at;

                    return (
                      <Link href={`/buzz/${post.id}`} key={post.id} className="block bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-primary/30 transition-colors">
                        {isRepost && (
                          <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground mb-2">
                            <Repeat2 className="h-3 w-3" /> Reposted by {pProfile?.business_name || post.users?.name}
                          </div>
                        )}

                        <div className="flex items-center gap-3 mb-3">
                          <div className="relative h-10 w-10 rounded-full bg-secondary flex items-center justify-center overflow-hidden border border-border">
                            {displayProfile?.logo_url ? <Image src={displayProfile.logo_url} alt="User" fill className="object-cover" /> : <span className="font-bold text-muted-foreground">{displayName?.charAt(0)}</span>}
                          </div>
                          <div>
                            <h3 className="font-bold text-foreground text-sm flex items-center gap-1">
                              {displayName} {post.users?.verification_level === 'verified' && <CheckCircle2 className="h-3 w-3 text-primary" />}
                            </h3>
                            <p className="text-[10px] text-muted-foreground">{formatDate(displayDate)}</p>
                          </div>
                        </div>
                        
                        <p className="text-sm text-foreground whitespace-pre-wrap mb-3 line-clamp-3">{displayContent}</p>
                        {displayImage && <div className="relative w-full aspect-video rounded-xl overflow-hidden mb-3 border border-border"><Image src={displayImage} alt="Buzz" fill className="object-cover" /></div>}
                        
                        <div className="flex items-center gap-4 border-t border-border pt-2">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                            <MessageSquare className="h-4 w-4" /> {post.buzz_comments?.[0]?.count || 0} Comments
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}