'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import {
  Loader2, MessageCircle, ShieldCheck, MapPin, ArrowLeft, Heart,
  Share2, Flag, Star, AlertCircle, Package, Store, Briefcase,
  Clock, CheckCircle2, ChevronRight, RefreshCcw, Tag, Eye,
  Info, X, Sparkles, Layers, Zap, Copy, Facebook, Twitter,
  TrendingUp, Award, Truck, Home as HomeIcon, Link2,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import { toggleFavorite, trackView } from '@/actions/social';
import { cn } from '@/lib/utils';

const haptic = () => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10);
};

export default function ListingClient() {
  const params = useParams();
  const router = useRouter();
  const listingId = params.id as string;

  const [listing, setListing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [activeTab, setActiveTab] = useState<'description' | 'reviews'>('description');
  const [reviews, setReviews] = useState<any[]>([]);
  const [sellerListings, setSellerListings] = useState<any[]>([]);
  const [similarListings, setSimilarListings] = useState<any[]>([]);
  const [sellerListingCount, setSellerListingCount] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const galleryRef = useRef<HTMLDivElement>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  }

  useEffect(() => {
    async function fetchListing() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          users(
            id, name, phone, store_slug, seller_code, verification_level,
            rating_avg, rating_count, account_mode, last_active_at, created_at,
            seller_profiles(business_name, logo_url, based_city, bio, categories, skills, hourly_rate, availability)
          )
        `)
        .eq('id', listingId)
        .maybeSingle();

      if (error) { setErrorMsg('Database Error: ' + error.message); setLoading(false); return; }
      if (!data) { setLoading(false); return; }

      setListing(data);
      if (user) trackView(data.id);

      if (user) {
        const { data: fav } = await supabase
          .from('favorites').select('id')
          .eq('user_id', user.id).eq('listing_id', data.id).maybeSingle();
        setIsFavorited(!!fav);
      }

      // Seller's other listings
      const { data: others } = await supabase
        .from('listings')
        .select('id, title, price, currency, price_negotiable, images, category, created_at')
        .eq('seller_id', data.seller_id).eq('status', 'active').neq('id', data.id)
        .order('created_at', { ascending: false }).limit(8);
      if (others) setSellerListings(others as any[]);

      // Seller's active listing count
      const { count } = await supabase
        .from('listings').select('*', { count: 'exact', head: true })
        .eq('seller_id', data.seller_id).eq('status', 'active');
      setSellerListingCount(count || 0);

      // Similar listings from same category
      if (data.category) {
        const { data: similar } = await supabase
          .from('listings')
          .select('id, title, price, currency, price_negotiable, images, created_at')
          .eq('status', 'active')
          .ilike('category', data.category)
          .neq('id', data.id)
          .neq('seller_id', data.seller_id)
          .order('created_at', { ascending: false })
          .limit(8);
        if (similar) setSimilarListings(similar as any[]);
      }

      setLoading(false);
    }

    if (listingId) fetchListing();
  }, [listingId]);

  useEffect(() => {
    if (activeTab !== 'reviews' || !listing) return;
    const sellerId = listing.seller_id;
    if (!sellerId) return;

    let cancelled = false;
    async function loadReviews() {
      setLoadingReviews(true);
      const supabase = createBrowserSupabase();
      const { data, error } = await supabase
        .from('reviews').select('*, reviewer:reviewer_id(name)')
        .eq('store_id', sellerId)
        .order('created_at', { ascending: false }).limit(20);
      if (!cancelled) {
        setReviews(!error && data ? (data as any[]) : []);
        setLoadingReviews(false);
      }
    }
    loadReviews();
    return () => { cancelled = true; };
  }, [activeTab, listing]);

  useEffect(() => {
    document.body.style.overflow = (lightboxOpen || shareOpen) ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [lightboxOpen, shareOpen]);

  async function handleFavorite() {
    haptic();
    if (!currentUser) {
      showToast('Sign in to save items');
      router.push(`/login?redirect=/listing/${listingId}`);
      return;
    }
    setIsFavorited((prev) => !prev);
    await toggleFavorite(listing.id);
    showToast(isFavorited ? 'Removed from saved' : 'Saved to favorites');
  }

  async function handleStartChat() {
    haptic();
    if (!currentUser) {
      showToast('Sign in to message seller');
      router.push(`/login?redirect=/listing/${listingId}`);
      return;
    }
    if (currentUser.id === listing.seller_id) { showToast('This is your own listing'); return; }

    setStartingChat(true);
    const supabase = createBrowserSupabase();

    const { data: existingChat } = await supabase
      .from('conversations').select('id')
      .eq('buyer_id', currentUser.id).eq('seller_id', listing.seller_id).eq('listing_id', listing.id).maybeSingle();

    if (existingChat) { router.push(`/messages/${existingChat.id}`); return; }

    const { data: newChat, error } = await supabase
      .from('conversations')
      .insert({ buyer_id: currentUser.id, seller_id: listing.seller_id, listing_id: listing.id })
      .select('id').single();

    if (error) {
      setStartingChat(false);
      showToast('Could not start chat');
      return;
    }
    router.push(`/messages/${newChat.id}`);
  }

  async function handleQuickQuestion(question: string) {
    haptic();
    if (!currentUser) {
      showToast('Sign in to message seller');
      router.push(`/login?redirect=/listing/${listingId}`);
      return;
    }
    if (currentUser.id === listing.seller_id) { showToast('This is your own listing'); return; }

    setStartingChat(true);
    const supabase = createBrowserSupabase();

    const { data: existingChat } = await supabase
      .from('conversations').select('id')
      .eq('buyer_id', currentUser.id).eq('seller_id', listing.seller_id).eq('listing_id', listing.id).maybeSingle();

    let chatId = existingChat?.id;
    if (!chatId) {
      const { data: newChat, error } = await supabase
        .from('conversations')
        .insert({ buyer_id: currentUser.id, seller_id: listing.seller_id, listing_id: listing.id })
        .select('id').single();
      if (error) { setStartingChat(false); showToast('Could not start chat'); return; }
      chatId = newChat.id;
    }

    await supabase.from('messages').insert({
      conversation_id: chatId,
      sender_id: currentUser.id,
      content: question,
    });

    router.push(`/messages/${chatId}`);
  }

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  async function copyLink() {
    haptic();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast('Link copied to clipboard');
      setShareOpen(false);
    } catch {
      showToast('Could not copy link');
    }
  }

  function shareWhatsApp() {
    haptic();
    const text = `Check out "${listing.title}" for ${listing.price_negotiable ? 'a negotiable price' : formatPrice(listing.price, listing.currency || 'NGN')} on PrimeMart:\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    setShareOpen(false);
  }

  function shareTwitter() {
    haptic();
    const text = `Check out "${listing.title}" on PrimeMart`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`, '_blank');
    setShareOpen(false);
  }

  function shareFacebook() {
    haptic();
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, '_blank');
    setShareOpen(false);
  }

  async function nativeShare() {
    haptic();
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title: listing.title,
          text: `Check out ${listing.title} on PrimeMart`,
          url: shareUrl,
        });
        setShareOpen(false);
      } catch { /* user cancelled */ }
    } else {
      setShareOpen(true);
    }
  }

  const handleGalleryScroll = useCallback(() => {
    const el = galleryRef.current;
    if (!el) return;
    const width = el.clientWidth;
    if (!width) return;
    setActiveImage(Math.max(0, Math.min(Math.round(el.scrollLeft / width), (listing?.images?.length || 1) - 1)));
  }, [listing]);

  function scrollToImage(index: number) {
    haptic();
    setActiveImage(index);
    const el = galleryRef.current;
    if (el) el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
  }

  /* ===================== STATES ===================== */

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (errorMsg) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center bg-background">
        <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">Error</h1>
        <p className="text-red-500 font-mono text-sm max-w-md break-words">{errorMsg}</p>
      </div>
    );
  }
  if (!listing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center bg-background">
        <Package className="h-16 w-16 text-muted-foreground mb-4 opacity-40" />
        <h1 className="text-xl font-bold text-foreground mb-2">Listing not found</h1>
        <Link href="/marketplace" className="mt-4 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  /* ===================== DERIVED ===================== */

  const userData = Array.isArray(listing.users) ? listing.users[0] : listing.users;
  const profile = Array.isArray(userData?.seller_profiles) ? userData.seller_profiles[0] : userData?.seller_profiles;

  const isFreelancer = userData?.account_mode === 'freelancer' || listing.category?.toLowerCase().includes('gig');
  const sellerName = profile?.business_name || userData?.name || 'Seller';
  const sellerLogo = profile?.logo_url;
  const isVerified = userData?.verification_level === 'verified';
  const isTopSeller = Number(userData?.rating_avg) >= 4.5 && Number(userData?.rating_count) >= 10;
  const storeLink = userData?.store_slug ? `/store/${userData.store_slug}` : userData?.seller_code ? `/store/${userData.seller_code}` : null;
  const portfolioLink = userData?.store_slug ? `/pro/${userData.store_slug}` : `/pro/${userData?.seller_code || userData?.id}`;

  const images: string[] = Array.isArray(listing.images) && listing.images.length > 0
    ? listing.images
    : ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=800&auto=format&fit=crop'];

  const priceText = listing.price_negotiable ? 'Negotiable' : formatPrice(listing.price, listing.currency || 'NGN');

  const isOnline = userData?.last_active_at
    ? Date.now() - new Date(userData.last_active_at).getTime() < 5 * 60 * 1000
    : false;

  const memberSince = userData?.created_at
    ? new Date(userData.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : null;

  const isFeatured = listing.featured_until && new Date(listing.featured_until).getTime() > Date.now();

  const cleanPhone = userData?.phone ? String(userData.phone).replace(/\D/g, '') : '';
  const whatsappLink = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hi ${sellerName}, I'm interested in "${listing.title}" on PrimeMart.`)}`
    : null;

  const skills: string[] = Array.isArray(profile?.skills) ? profile.skills : [];
  const tags: string[] = Array.isArray(listing.tags) ? listing.tags : [];

  // Quick preset questions tailored to product vs. service
  const quickQuestions: string[] = isFreelancer
    ? [
        `Hi ${sellerName}, are you available for a new project?`,
        `Can we discuss the scope of "${listing.title}"?`,
        `What's your typical turnaround time for this gig?`,
      ]
    : [
        `Hi ${sellerName}, is "${listing.title}" still available?`,
        listing.price_negotiable ? `Is the price negotiable?` : `Can you deliver to my location?`,
        `Can I see more photos of "${listing.title}"?`,
      ];

  /* ===================== RENDER ===================== */

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-background pb-28 md:pb-12">

      {/* ==== STICKY TOP APP BAR ==== */}
      <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-border/50 bg-background/85 px-3 backdrop-blur-xl">
        <button onClick={() => { haptic(); router.back(); }} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-secondary transition-colors" aria-label="Go back">
          <ArrowLeft className="h-5 w-5 text-foreground" />
        </button>
        <h1 className="min-w-0 flex-1 truncate px-2 text-center text-sm font-bold text-foreground">{listing.title}</h1>
        <div className="flex shrink-0 items-center gap-1">
          <button onClick={nativeShare} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-secondary transition-colors" aria-label="Share">
            <Share2 className="h-5 w-5 text-foreground" />
          </button>
          <button onClick={handleFavorite} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-secondary transition-colors" aria-label="Save">
            <Heart className={cn('h-5 w-5 transition-colors', isFavorited ? 'fill-red-500 text-red-500' : 'text-foreground')} />
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl min-w-0 px-3 py-4 sm:px-6 sm:py-6">

        {/* ==== BREADCRUMB (desktop) ==== */}
        <nav className="hidden md:flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-4 flex-wrap">
          <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <Link href={isFreelancer ? '/gigs' : '/marketplace'} className="hover:text-foreground transition-colors">
            {isFreelancer ? 'Gigs' : 'Marketplace'}
          </Link>
          {listing.category && (
            <>
              <ChevronRight className="h-3 w-3" />
              <Link href={`/search?category=${encodeURIComponent(listing.category)}`} className="hover:text-foreground transition-colors">
                {listing.category}
              </Link>
            </>
          )}
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground font-bold truncate max-w-[200px]">{listing.title}</span>
        </nav>

        <div className="grid w-full min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">

          {/* ===================== LEFT COLUMN ===================== */}
          <div className="min-w-0 space-y-5">

            {/* ==== IMAGE GALLERY ==== */}
            <div className="w-full min-w-0 space-y-3">
              <div className="relative w-full overflow-hidden rounded-3xl border border-border bg-secondary shadow-sm">
                <div ref={galleryRef} onScroll={handleGalleryScroll} className="flex w-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {images.map((img: string, i: number) => (
                    <button key={i} type="button" onClick={() => { haptic(); setLightboxOpen(true); }} className="relative aspect-[4/3] w-full shrink-0 snap-center sm:aspect-[16/10]">
                      <Image src={img} alt={`${listing.title} - image ${i + 1}`} fill className="object-cover" priority={i === 0} sizes="(max-width: 1024px) 100vw, 60vw" />
                    </button>
                  ))}
                </div>

                {/* Badges top-left */}
                <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5 max-w-[70%]">
                  {isFeatured && (
                    <span className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-lg">
                      <Award className="h-3 w-3" /> Featured
                    </span>
                  )}
                  {isFreelancer && (
                    <span className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-primary/90 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-primary-foreground shadow-lg backdrop-blur-md">
                      <Briefcase className="h-3 w-3" /> Service
                    </span>
                  )}
                  {listing.status === 'sold' && (
                    <span className="pointer-events-auto rounded-full bg-red-500 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-lg">Sold</span>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md">
                    {activeImage + 1} / {images.length}
                  </div>
                )}
                <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/50 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-md flex items-center gap-1">
                  <Eye className="h-3 w-3" /> Tap to zoom
                </div>
              </div>

              {images.length > 1 && (
                <div className="w-full max-w-full overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="flex gap-2">
                    {images.map((img: string, i: number) => (
                      <button key={i} type="button" onClick={() => scrollToImage(i)} className={cn('relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all', activeImage === i ? 'border-primary ring-2 ring-primary/20' : 'border-transparent opacity-60 hover:opacity-100')}>
                        <Image src={img} alt={`Thumbnail ${i + 1}`} fill className="object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ==== TITLE + PRICE CARD ==== */}
            <div className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <div className="flex flex-wrap gap-1.5">
                  <Link href={`/search?category=${encodeURIComponent(listing.category || 'General')}`} className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-primary hover:bg-primary/20 transition-colors">
                    {isFreelancer ? <Briefcase className="h-3 w-3" /> : <Tag className="h-3 w-3" />}
                    {listing.category || 'General'}
                  </Link>
                  {listing.price_negotiable && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      <TrendingUp className="h-3 w-3" /> Negotiable
                    </span>
                  )}
                </div>
                <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                  <Eye className="h-3.5 w-3.5" /> {listing.views || listing.view_count || 0} views
                </span>
              </div>

              <h1 className="break-words text-xl font-black leading-snug text-foreground sm:text-2xl lg:text-3xl">{listing.title}</h1>

              <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {isFreelancer ? 'Starting price' : 'Price'}
                  </p>
                  <p className={cn('break-words text-2xl font-black sm:text-3xl', listing.price_negotiable ? 'text-amber-500' : 'text-primary')}>
                    {priceText}
                  </p>
                </div>
                {listing.quantity && !isFreelancer && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-[11px] font-bold text-foreground">
                    <Package className="h-3.5 w-3.5" /> Qty: {listing.quantity}
                  </span>
                )}
              </div>
            </div>

            {/* ==== SELLER CARD ==== */}
            <div className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm">
              <div className="flex min-w-0 items-start gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-primary/20 bg-secondary">
                  {sellerLogo ? <Image src={sellerLogo} alt={sellerName} fill className="object-cover" /> : <span className="flex h-full w-full items-center justify-center text-xl font-bold text-foreground">{sellerName.charAt(0)}</span>}
                  {isOnline && <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-card bg-green-500" />}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="flex flex-wrap items-center gap-1.5 text-base font-bold text-foreground">
                    <span className="break-words">{sellerName}</span>
                    {isVerified && <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />}
                    {isTopSeller && <Award className="h-4 w-4 shrink-0 text-amber-500" />}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{profile?.based_city || 'Nigeria'}</span>
                    {isOnline && <><span className="mx-1">·</span><span className="text-green-500 font-bold">Online</span></>}
                  </p>

                  {/* Trust badges row */}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                        <ShieldCheck className="h-3 w-3" /> Verified
                      </span>
                    )}
                    {isTopSeller && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                        <Award className="h-3 w-3" /> Top Seller
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-md bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-600 dark:text-green-400">
                      <Zap className="h-3 w-3" /> Fast Responder
                    </span>
                    {memberSince && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                        <Clock className="h-3 w-3" /> Since {memberSince}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Seller stats grid */}
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-border bg-secondary/40 p-3">
                <div className="text-center">
                  <p className="text-lg font-black text-foreground">{sellerListingCount}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Listings</p>
                </div>
                <div className="border-x border-border text-center">
                  <p className="flex items-center justify-center gap-1 text-lg font-black text-amber-500">
                    <Star className="h-4 w-4 fill-amber-500" />
                    {userData?.rating_avg ? Number(userData.rating_avg).toFixed(1) : 'New'}
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{userData?.rating_count || 0} reviews</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-black text-green-500">{isOnline ? '<1h' : '<24h'}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Responds</p>
                </div>
              </div>

              {profile?.bio && <p className="mt-3 break-words border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground line-clamp-4">{profile.bio}</p>}

              {skills.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {skills.map((skill: string) => (
                    <span key={skill} className="rounded-lg border border-border bg-secondary px-2.5 py-1 text-[11px] font-bold text-foreground">{skill}</span>
                  ))}
                </div>
              )}

              {/* Visit store / portfolio */}
              {isFreelancer ? (
                <Link href={portfolioLink} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-primary/20 bg-primary/5 py-2.5 text-sm font-bold text-primary hover:bg-primary/10 transition-colors">
                  View Full Portfolio <ChevronRight className="h-4 w-4" />
                </Link>
              ) : storeLink ? (
                <Link href={storeLink} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-primary/20 bg-primary/5 py-2.5 text-sm font-bold text-primary hover:bg-primary/10 transition-colors">
                  <Store className="h-4 w-4" /> Visit Store <ChevronRight className="h-4 w-4" />
                </Link>
              ) : null}
            </div>

            {/* ==== QUICK QUESTIONS ==== */}
            <div className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-black text-foreground">
                <MessageCircle className="h-4 w-4 text-primary" /> Quick questions
              </h4>
              <p className="mb-3 text-xs text-muted-foreground">
                Tap a question to instantly start a chat with {sellerName}
              </p>
              <div className="flex flex-wrap gap-2">
                {quickQuestions.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => handleQuickQuestion(q)}
                    disabled={startingChat}
                    className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-2 text-xs font-bold text-foreground transition-all hover:border-primary/40 hover:bg-primary/5 hover:text-primary disabled:opacity-50 active:scale-95"
                  >
                    <Zap className="h-3 w-3 shrink-0" />
                    <span className="truncate max-w-[260px]">{q}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ==== DELIVERY INFO ==== */}
            {!isFreelancer && (
              <div className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-black text-foreground">
                  <Truck className="h-4 w-4 text-primary" /> Delivery & Pickup
                </h4>
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <HomeIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground">Pickup</p>
                      <p className="text-xs text-muted-foreground">
                        {profile?.based_city ? `Available in ${profile.based_city}` : 'Contact seller for pickup location'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Truck className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground">Delivery</p>
                      <p className="text-xs text-muted-foreground">
                        Message seller to arrange delivery fee & timing
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==== DESCRIPTION / REVIEWS ==== */}
            <div className="min-w-0 overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
              <div className="flex border-b border-border">
                <button onClick={() => { haptic(); setActiveTab('description'); }} className={cn('flex-1 py-3.5 text-sm font-bold transition-colors', activeTab === 'description' ? 'border-b-2 border-primary bg-primary/5 text-primary' : 'text-muted-foreground hover:bg-secondary/50')}>
                  {isFreelancer ? 'About This Gig' : 'Description'}
                </button>
                <button onClick={() => { haptic(); setActiveTab('reviews'); }} className={cn('flex-1 py-3.5 text-sm font-bold transition-colors', activeTab === 'reviews' ? 'border-b-2 border-primary bg-primary/5 text-primary' : 'text-muted-foreground hover:bg-secondary/50')}>
                  Reviews ({userData?.rating_count || reviews.length || 0})
                </button>
              </div>

              <div className="min-w-0 p-4 sm:p-6">
                {activeTab === 'description' && (
                  <div className="min-w-0 space-y-5">
                    <div className="break-words whitespace-pre-wrap text-[15px] leading-relaxed text-foreground overflow-wrap-anywhere">
                      {listing.description || 'No description provided.'}
                    </div>

                    <div className="rounded-2xl border border-border bg-secondary/30 p-4">
                      <h4 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground">
                        <Layers className="h-3.5 w-3.5" /> Details
                      </h4>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">Category</p>
                          <p className="truncate font-bold text-foreground">{listing.category || 'General'}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">Listing ID</p>
                          <p className="truncate font-mono text-xs font-bold text-foreground">#{String(listing.id).slice(0, 8).toUpperCase()}</p>
                        </div>
                        {isFreelancer && listing.delivery_time && (
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground"><Clock className="h-3 w-3" /> Delivery</p>
                            <p className="truncate font-bold text-foreground">{listing.delivery_time}</p>
                          </div>
                        )}
                        {isFreelancer && listing.revisions && (
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground"><RefreshCcw className="h-3 w-3" /> Revisions</p>
                            <p className="truncate font-bold text-foreground">{listing.revisions}</p>
                          </div>
                        )}
                        {!isFreelancer && (
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground">Availability</p>
                            <p className="truncate font-bold text-foreground">{listing.status === 'active' ? 'In Stock' : listing.status}</p>
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">Posted</p>
                          <p className="truncate font-bold text-foreground">{new Date(listing.created_at).toLocaleDateString()}</p>
                        </div>
                      </div>
                    </div>

                    {tags.length > 0 && (
                      <div>
                        <h4 className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground">
                          <Tag className="h-3.5 w-3.5" /> Tags
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          {tags.map((tag: string) => (
                            <Link key={tag} href={`/search?q=${encodeURIComponent(tag)}`} className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors">
                              #{tag}
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                      <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground">
                        <ShieldCheck className="h-4 w-4 text-primary" /> PrimeMart Safety Tips
                      </h4>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                        <li className="flex items-start gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" /><span>Always communicate inside PrimeMart chat before paying.</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" /><span>Meet in a public place for physical product exchanges.</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" /><span>Never send money before you have confirmed the item or service.</span></li>
                      </ul>
                    </div>
                  </div>
                )}

                {activeTab === 'reviews' && (
                  <div className="min-w-0">
                    {loadingReviews ? (
                      <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                    ) : reviews.length === 0 ? (
                      <div className="py-8 text-center">
                        <Star className="mx-auto mb-2 h-10 w-10 opacity-20" />
                        <p className="text-sm font-bold text-foreground">No reviews yet</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Be the first to review this {isFreelancer ? 'freelancer' : 'seller'} after a deal.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex items-center gap-4 rounded-2xl border border-border bg-secondary/30 p-4">
                          <div className="text-center">
                            <p className="text-3xl font-black text-foreground">{userData?.rating_avg ? Number(userData.rating_avg).toFixed(1) : '0.0'}</p>
                            <div className="mt-1 flex items-center justify-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star key={n} className={cn('h-3.5 w-3.5', n <= Math.round(Number(userData?.rating_avg) || 0) ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground/30')} />
                              ))}
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">{userData?.rating_count || reviews.length} reviews</p>
                          </div>
                          <div className="min-w-0 flex-1 border-l border-border pl-4">
                            <p className="text-xs font-bold text-foreground">Trusted by PrimeMart buyers</p>
                            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Real reviews from real transactions on PrimeMart.</p>
                          </div>
                        </div>

                        {reviews.map((rev: any) => {
                          const reviewerName = rev.reviewer?.name || 'Anonymous';
                          const rating = Number(rev.rating) || 0;
                          return (
                            <div key={rev.id} className="min-w-0 border-b border-border pb-4 last:border-0 last:pb-0">
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <p className="truncate text-sm font-bold text-foreground">{reviewerName}</p>
                                <div className="flex shrink-0 items-center gap-0.5">
                                  {[1, 2, 3, 4, 5].map((n) => (
                                    <Star key={n} className={cn('h-3 w-3', n <= rating ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground/30')} />
                                  ))}
                                </div>
                              </div>
                              {rev.comment && <p className="break-words text-xs leading-relaxed text-muted-foreground">{rev.comment}</p>}
                              <p className="mt-1.5 text-[10px] text-muted-foreground/70">{new Date(rev.created_at).toLocaleDateString()}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* ==== SIMILAR LISTINGS (same category) ==== */}
            {similarListings.length > 0 && (
              <div className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-black text-foreground">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Also in {listing.category}
                  </h3>
                  <Link href={`/search?category=${encodeURIComponent(listing.category || '')}`} className="flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                    See all <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="w-full max-w-full overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="flex gap-3">
                    {similarListings.map((item: any) => {
                      const img = item.images?.[0] || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400&auto=format&fit=crop';
                      return (
                        <Link key={item.id} href={`/listing/${item.id}`} className="group w-[140px] shrink-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:border-primary/40 sm:w-[160px]">
                          <div className="relative aspect-square w-full overflow-hidden bg-secondary">
                            <Image src={img} alt={item.title} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="160px" />
                          </div>
                          <div className="p-2.5">
                            <p className="truncate text-xs font-bold text-foreground">{item.title}</p>
                            <p className="mt-0.5 truncate text-sm font-black text-primary">{item.price_negotiable ? 'Negotiable' : formatPrice(item.price, item.currency || 'NGN')}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==== MORE FROM SELLER ==== */}
            {sellerListings.length > 0 && (
              <div className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-black text-foreground">
                    <Store className="h-4 w-4 text-primary" />
                    More from {sellerName}
                  </h3>
                  {storeLink && (
                    <Link href={storeLink} className="flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                      See all <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
                <div className="w-full max-w-full overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="flex gap-3">
                    {sellerListings.map((item: any) => {
                      const img = item.images?.[0] || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400&auto=format&fit=crop';
                      return (
                        <Link key={item.id} href={`/listing/${item.id}`} className="group w-[140px] shrink-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:border-primary/40 sm:w-[160px]">
                          <div className="relative aspect-square w-full overflow-hidden bg-secondary">
                            <Image src={img} alt={item.title} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="160px" />
                          </div>
                          <div className="p-2.5">
                            <p className="truncate text-xs font-bold text-foreground">{item.title}</p>
                            <p className="mt-0.5 truncate text-sm font-black text-primary">{item.price_negotiable ? 'Negotiable' : formatPrice(item.price, item.currency || 'NGN')}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==== REPORT ==== */}
            <div className="flex justify-center pb-2">
              <Link href={`/report?type=listing&id=${listing.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-red-500 transition-colors">
                <Flag className="h-3.5 w-3.5" /> Report this listing
              </Link>
            </div>
          </div>

          {/* ===================== RIGHT COLUMN (Desktop) ===================== */}
          <div className="hidden min-w-0 lg:block">
            <div className="sticky top-20 space-y-4">
              <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-xl">
                <div className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-full bg-primary/10 blur-3xl" />
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {isFreelancer ? 'Starting at' : 'Price'}
                </p>
                <p className={cn('mb-4 break-words text-3xl font-black', listing.price_negotiable ? 'text-amber-500' : 'text-foreground')}>{priceText}</p>

                {isFreelancer && (
                  <div className="mb-5 space-y-2.5 rounded-2xl border border-border bg-secondary/50 p-3.5">
                    {listing.delivery_time && <div className="flex items-center gap-2 text-xs font-medium text-foreground"><Clock className="h-4 w-4 text-primary" /> Delivery: {listing.delivery_time}</div>}
                    {listing.revisions && <div className="flex items-center gap-2 text-xs font-medium text-foreground"><RefreshCcw className="h-4 w-4 text-primary" /> {listing.revisions}</div>}
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {tags.map((tag: string) => (
                          <span key={tag} className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                            <Tag className="h-2.5 w-2.5" /> {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2.5">
                  <button onClick={handleStartChat} disabled={startingChat} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-black text-primary-foreground shadow-lg shadow-primary/20 transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-70">
                    {startingChat ? <Loader2 className="h-5 w-5 animate-spin" /> : isFreelancer ? <Briefcase className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
                    {isFreelancer ? 'Hire Me' : 'Message Seller'}
                  </button>

                  {whatsappLink && (
                    <a href={whatsappLink} target="_blank" rel="noreferrer" className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] py-3 text-sm font-bold text-white shadow-md hover:bg-[#20bd5a] transition-colors">
                      <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
                    </a>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={handleFavorite} className="flex items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-xs font-bold text-foreground hover:bg-secondary transition-colors">
                      <Heart className={cn('h-4 w-4', isFavorited && 'fill-red-500 text-red-500')} />
                      {isFavorited ? 'Saved' : 'Save'}
                    </button>
                    <button onClick={nativeShare} className="flex items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-xs font-bold text-foreground hover:bg-secondary transition-colors">
                      <Share2 className="h-4 w-4" /> Share
                    </button>
                  </div>
                </div>
              </div>

              {isFreelancer && (
                <div className="rounded-3xl border border-primary/20 bg-primary/5 p-5">
                  <h4 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-foreground"><ShieldCheck className="h-4 w-4 text-primary" /> PrimeMart Guarantee</h4>
                  <p className="text-xs leading-relaxed text-muted-foreground">Your payment is protected. You only pay when you are 100% satisfied with the work delivered.</p>
                </div>
              )}

              <div className="rounded-3xl border border-border bg-card p-5">
                <h4 className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground"><Info className="h-3.5 w-3.5" /> Quick Facts</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2"><span className="text-muted-foreground">Category</span><span className="truncate font-bold text-foreground">{listing.category || 'General'}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-muted-foreground">Posted</span><span className="font-bold text-foreground">{new Date(listing.created_at).toLocaleDateString()}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-muted-foreground">Views</span><span className="font-bold text-foreground">{listing.views || listing.view_count || 0}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-muted-foreground">Seller since</span><span className="font-bold text-foreground">{memberSince || 'New'}</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==== MOBILE STICKY BOTTOM BAR ==== */}
      <div className="fixed inset-x-0 bottom-0 z-40 w-full max-w-full border-t border-border bg-background/95 px-3 py-2.5 backdrop-blur-xl lg:hidden pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <div className="min-w-0 shrink-0">
            <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{isFreelancer ? 'From' : 'Price'}</p>
            <p className="max-w-[90px] truncate text-base font-black leading-tight text-foreground">{priceText}</p>
          </div>
          <button onClick={handleStartChat} disabled={startingChat} className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-3 text-sm font-bold text-primary-foreground shadow-lg transition-transform active:scale-95 disabled:opacity-70">
            {startingChat ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : isFreelancer ? <Briefcase className="h-4 w-4 shrink-0" /> : <MessageCircle className="h-4 w-4 shrink-0" />}
            <span className="truncate">{isFreelancer ? 'Hire Me' : 'Message Seller'}</span>
          </button>
          {whatsappLink && (
            <a href={whatsappLink} target="_blank" rel="noreferrer" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white shadow-md active:scale-95 transition-transform" aria-label="Chat on WhatsApp">
              <MessageCircle className="h-5 w-5" />
            </a>
          )}
          <button onClick={handleFavorite} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background active:scale-95 transition-transform" aria-label="Save">
            <Heart className={cn('h-5 w-5', isFavorited ? 'fill-red-500 text-red-500' : 'text-foreground')} />
          </button>
        </div>
      </div>

      {/* ==== LIGHTBOX ==== */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-[200] flex flex-col bg-black/95 backdrop-blur-sm animate-in fade-in" onClick={() => setLightboxOpen(false)}>
          <div className="flex items-center justify-between p-4">
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white">{activeImage + 1} / {images.length}</span>
            <button onClick={() => setLightboxOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-hidden px-2" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-full w-full max-w-4xl">
              <Image src={images[activeImage]} alt={`${listing.title} - image ${activeImage + 1}`} fill className="object-contain" sizes="100vw" />
            </div>
          </div>
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" onClick={(e) => e.stopPropagation()}>
              {images.map((img: string, i: number) => (
                <button key={i} onClick={() => setActiveImage(i)} className={cn('relative h-14 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all', activeImage === i ? 'border-primary' : 'border-white/20 opacity-60')}>
                  <Image src={img} alt={`Thumbnail ${i + 1}`} fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==== SHARE SHEET ==== */}
      {shareOpen && (
        <div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={() => setShareOpen(false)}>
          <div className="w-full max-w-sm rounded-t-3xl bg-card border-t border-border p-5 animate-in slide-in-from-bottom-full sm:rounded-3xl sm:border" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-black text-foreground">Share this {isFreelancer ? 'gig' : 'listing'}</h3>
              <button onClick={() => setShareOpen(false)} className="rounded-full p-2 hover:bg-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <button onClick={shareWhatsApp} className="flex flex-col items-center gap-2 rounded-xl p-3 hover:bg-secondary transition-colors active:scale-95">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-md">
                  <MessageCircle className="h-6 w-6" />
                </div>
                <span className="text-[10px] font-bold text-foreground">WhatsApp</span>
              </button>
              <button onClick={shareTwitter} className="flex flex-col items-center gap-2 rounded-xl p-3 hover:bg-secondary transition-colors active:scale-95">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black text-white shadow-md">
                  <Twitter className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-bold text-foreground">Twitter</span>
              </button>
              <button onClick={shareFacebook} className="flex flex-col items-center gap-2 rounded-xl p-3 hover:bg-secondary transition-colors active:scale-95">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-md">
                  <Facebook className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-bold text-foreground">Facebook</span>
              </button>
              <button onClick={copyLink} className="flex flex-col items-center gap-2 rounded-xl p-3 hover:bg-secondary transition-colors active:scale-95">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-foreground shadow-md">
                  <Copy className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-bold text-foreground">Copy Link</span>
              </button>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-background p-2.5">
              <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{shareUrl}</p>
            </div>
          </div>
        </div>
      )}

      {/* ==== TOAST ==== */}
      {toast && (
        <div className="fixed bottom-28 left-1/2 z-[300] -translate-x-1/2 rounded-full bg-foreground px-4 py-2.5 text-xs font-bold text-background shadow-2xl animate-in fade-in slide-in-from-bottom-4 lg:bottom-8">
          {toast}
        </div>
      )}
    </div>
  );
}