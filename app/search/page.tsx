'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter, useSearchParams } from 'next/navigation';
import { ListingGrid, SkeletonGrid } from '@/features/marketplace/grid';
import { Search, ArrowLeft, SlidersHorizontal, X, Store, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export default function SearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') || 'All';

  const [allListings, setAllListings] = useState<any[]>([]);
  const [searchedSellers, setSearchedSellers] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [activeCategory, setActiveCategory] = useState(initialCategory);

  useEffect(() => {
    async function fetchCategories() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.from('categories').select('*').eq('active', true).order('sort_order');
      if (data) setCategories(data);
    }
    fetchCategories();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { performSearch(); }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, minPrice, maxPrice, activeCategory]);

  async function performSearch() {
    setLoading(true);
    const supabase = createBrowserSupabase();
    
    try {
      let sellerIds: string[] = [];
      const rawTerm = searchQuery.trim();

      // 1. Search Sellers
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

      // 2. Search Listings
      let query = supabase.from('listings').select(`*, users(name, verification_level, store_slug), seller_profiles!listings_seller_profile_fkey(business_name, logo_url)`).eq('status', 'active');

      // Hide Gigs from general search
      query = query.not('category', 'ilike', 'services').not('category', 'ilike', 'gigs');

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

      const { data: listingsData } = await query;
      setAllListings(listingsData || []);

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function clearFilters() {
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setActiveCategory('All');
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      
      {/* STICKY SEARCH HEADER */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </button>
          
          <div className="relative flex-1 flex items-center w-full h-12 rounded-xl bg-secondary border border-border focus-within:border-primary/50 transition-all overflow-hidden">
            <Search className="absolute left-4 h-4 w-4 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Search products, brands, or stores..." 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="w-full h-full bg-transparent pl-10 pr-10 text-foreground placeholder:text-muted-foreground focus:outline-none text-sm font-medium" 
              autoFocus
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 p-1 rounded-full bg-border/50 text-muted-foreground hover:bg-border">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        
        {/* FILTER BAR */}
        <div className="max-w-2xl mx-auto px-4 pb-3 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <input type="number" placeholder="Min ₦" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="w-24 shrink-0 rounded-lg border border-border bg-card px-3 py-2 text-xs outline-none focus:border-primary/50" />
          <input type="number" placeholder="Max ₦" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="w-24 shrink-0 rounded-lg border border-border bg-card px-3 py-2 text-xs outline-none focus:border-primary/50" />
          
          <div className="h-8 w-px bg-border shrink-0 self-center mx-1" />
          
          <button onClick={() => setActiveCategory('All')} className={cn("shrink-0 rounded-lg px-3 py-2 text-xs font-bold border transition-colors", activeCategory === 'All' ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border")}>All</button>
          
          {categories.map(cat => (
            <button key={cat.id} onClick={() => setActiveCategory(cat.name)} className={cn("shrink-0 rounded-lg px-3 py-2 text-xs font-bold border transition-colors", activeCategory === cat.name ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border")}>{cat.name}</button>
          ))}
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 mt-6">
        {loading ? (
          <SkeletonGrid count={6} />
        ) : (
          <div className="space-y-10">
            
            {/* MATCHING SELLERS */}
            {searchedSellers.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Store className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-bold text-foreground">Matching Stores</h2>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-4 [scrollbar-width:none]">
                  {searchedSellers.map((seller) => {
                    const storeName = seller.seller_profiles?.business_name || seller.name;
                    return (
                      <Link key={seller.id} href={`/store/${seller.store_slug || seller.seller_code}`} className="w-[120px] shrink-0 flex flex-col items-center justify-center rounded-2xl bg-card border border-border p-4 text-center shadow-sm">
                        <div className="relative mb-2 h-14 w-14 overflow-hidden rounded-full bg-secondary flex items-center justify-center border border-border">
                          {seller.seller_profiles?.logo_url ? <Image src={seller.seller_profiles.logo_url} alt={storeName} fill className="object-cover" /> : <Store className="h-5 w-5 text-muted-foreground" />}
                        </div>
                        <div className="flex items-center justify-center gap-1 w-full mb-0.5">
                          <h3 className="font-bold text-foreground text-[11px] truncate max-w-[80px]">{storeName}</h3>
                          {seller.verification_level === 'verified' && <CheckCircle2 className="h-3 w-3 text-primary shrink-0" />}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MATCHING PRODUCTS */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-foreground">{allListings.length} Results found</h2>
                {(searchQuery || minPrice || maxPrice || activeCategory !== 'All') && (
                  <button onClick={clearFilters} className="text-xs font-bold text-muted-foreground hover:text-foreground bg-secondary px-3 py-1.5 rounded-lg">Clear Filters</button>
                )}
              </div>

              {allListings.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Search className="h-10 w-10 text-muted-foreground opacity-30 mb-4" />
                  <h3 className="text-lg font-bold text-foreground mb-1">No results found</h3>
                  <p className="text-sm text-muted-foreground">Try adjusting your search terms or filters.</p>
                </div>
              ) : (
                <ListingGrid listings={allListings} />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}