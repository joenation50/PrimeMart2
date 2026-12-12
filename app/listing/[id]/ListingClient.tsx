'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { 
  Loader2, MessageCircle, ShieldCheck, MapPin, ArrowLeft, Heart, 
  Share2, Flag, Star, AlertCircle, Package, Store, Briefcase, 
  Clock, CheckCircle2, ChevronRight, PlayCircle
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import { toggleFavorite, trackView } from '@/actions/social';
import { cn } from '@/lib/utils';

export default function ListingClient() {
  const params = useParams();
  const router = useRouter();
  const [listing, setListing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [isFavorited, setIsFavorited] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [activeTab, setActiveTab] = useState<'description' | 'reviews'>('description');

  useEffect(() => {
    async function fetchListing() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      // SAFE QUERY: Fetching users and joining seller_profiles correctly
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          users(
            id, name, phone, store_slug, seller_code, verification_level, rating_avg, rating_count, account_mode,
            seller_profiles(business_name, logo_url, based_city, bio, categories, skills, hourly_rate, availability)
          )
        `)
        .eq('id', params.id)
        .maybeSingle();
      
      if (error) {
        setErrorMsg("Database Error: " + error.message);
      } else if (data) {
        setListing(data);
        if (user) {
          trackView(data.id);
          const { data: fav } = await supabase.from('favorites').select('id').eq('user_id', user.id).eq('listing_id', data.id).maybeSingle();
          setIsFavorited(!!fav);
        }
      }
      setLoading(false);
    }
    fetchListing();
  }, [params.id]);

  async function handleFavorite() {
    if (!currentUser) { alert("Please join PrimeMart to save your favorite items!"); router.push(`/login?redirect=/listing/${params.id}`); return; }
    setIsFavorited(!isFavorited);
    await toggleFavorite(listing.id);
  }

  async function handleStartChat() {
    if (!currentUser) { alert("Please sign in to message this seller."); router.push(`/login?redirect=/listing/${params.id}`); return; }
    const sellerId = listing.seller_id;
    if (currentUser.id === sellerId) { alert("This is your own listing!"); return; }

    setStartingChat(true);
    const supabase = createBrowserSupabase();
    const { data: existingChat } = await supabase.from('conversations').select('id').eq('buyer_id', currentUser.id).eq('seller_id', sellerId).eq('listing_id', listing.id).maybeSingle();

    if (existingChat) { router.push(`/messages/${existingChat.id}`); return; }

    const { data: newChat, error } = await supabase.from('conversations').insert({ buyer_id: currentUser.id, seller_id: sellerId, listing_id: listing.id }).select('id').single();
    if (error) { alert("Could not start chat: " + error.message); setStartingChat(false); return; }
    router.push(`/messages/${newChat.id}`);
  }

  async function handleShare() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: listing.title, text: `Check out ${listing.title} on PrimeMart`, url });
      else { await navigator.clipboard.writeText(url); alert('Link copied to clipboard!'); }
    } catch (err) {}
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (errorMsg) return <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center"><AlertCircle className="h-12 w-12 text-red-500 mb-4" /><h1 className="text-xl font-bold text-foreground mb-2">Error</h1><p className="text-red-500 font-mono text-sm max-w-md">{errorMsg}</p></div>;
  if (!listing) return <div className="text-center py-20 text-foreground">Listing not found.</div>;

  // DATA EXTRACTION
  const userData = Array.isArray(listing.users) ? listing.users[0] : listing.users;
  const profile = Array.isArray(userData?.seller_profiles) ? userData.seller_profiles[0] : userData?.seller_profiles;
  
  const isFreelancer = userData?.account_mode === 'freelancer' || listing.category?.toLowerCase().includes('gig');
  const sellerName = profile?.business_name || userData?.name || 'Seller';
  const sellerLogo = profile?.logo_url;
  const isVerified = userData?.verification_level === 'verified';
  const storeLink = userData?.store_slug ? `/store/${userData.store_slug}` : userData?.seller_code ? `/store/${userData.seller_code}` : null;
  const portfolioLink = userData?.store_slug ? `/pro/${userData.store_slug}` : `/pro/${userData?.seller_code}`;
  
  const images = listing.images || [];
  const primaryImage = images.length > 0 ? images[activeImage] : "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=600&auto=format&fit=crop";

  return (
    <div className="min-h-screen bg-background pb-32 md:pb-12">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <Link href={isFreelancer ? '/gigs' : '/marketplace'} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 font-medium">
          <ArrowLeft className="h-4 w-4" /> Back to {isFreelancer ? 'Gigs' : 'Marketplace'}
        </Link>
        
        <div className="grid lg:grid-cols-[1fr_380px] gap-8">
          
          {/* LEFT COLUMN: Images & Details */}
          <div className="space-y-8">
            
            {/* HERO IMAGE / GALLERY */}
            <div className="space-y-3">
              <div className="relative aspect-[16/9] md:aspect-[2/1] rounded-[2rem] overflow-hidden bg-secondary border border-border shadow-sm">
                <Image src={primaryImage} alt={listing.title} fill className="object-cover" priority />
                <button onClick={handleFavorite} className="absolute top-4 right-4 p-3 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-white hover:scale-110 transition-transform">
                  <Heart className={cn("h-5 w-5 transition-colors", isFavorited ? "fill-red-500 text-red-500" : "text-white")} />
                </button>
                
                {isFreelancer && (
                  <div className="absolute top-4 left-4 bg-primary/90 text-primary-foreground backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-widest flex items-center gap-1.5 shadow-lg">
                    <Briefcase className="h-3.5 w-3.5" /> Service
                  </div>
                )}
              </div>
              
              {images.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">
                  {images.map((img: string, i: number) => (
                    <button key={i} onClick={() => setActiveImage(i)} className={cn("relative h-20 w-24 shrink-0 rounded-xl overflow-hidden border-2 transition-all", activeImage === i ? "border-primary ring-2 ring-primary/20 scale-105" : "border-transparent opacity-60 hover:opacity-100")}>
                      <Image src={img} alt={`View ${i+1}`} fill className="object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* TITLE & INFO (Mobile View) */}
            <div className="lg:hidden">
              <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">{listing.category || 'General'}</p>
              <h1 className="text-2xl font-black text-foreground leading-tight mb-4">{listing.title}</h1>
            </div>

            {/* FREELANCER PROFILE CARD */}
            {isFreelancer ? (
              <div className="bg-card border border-border rounded-3xl p-6 shadow-sm">
                <div className="flex items-start gap-4">
                  <div className="relative h-16 w-16 rounded-full overflow-hidden border-2 border-primary/20 shrink-0">
                    {sellerLogo ? <Image src={sellerLogo} alt={sellerName} fill className="object-cover" /> : <span className="flex items-center justify-center h-full text-2xl font-bold bg-secondary">{sellerName.charAt(0)}</span>}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-lg flex items-center gap-2">
                      {sellerName} {isVerified && <ShieldCheck className="h-5 w-5 text-primary" />}
                    </h3>
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mb-1">
                      <MapPin className="h-3.5 w-3.5" /> {profile?.based_city || 'Nigeria'}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="flex items-center gap-1 text-sm font-bold text-amber-500 bg-amber-500/10 px-2 py-1 rounded-md">
                        <Star className="h-3.5 w-3.5 fill-amber-500" /> {userData?.rating_avg?.toFixed(1) || 'New'}
                      </span>
                      <span className="text-xs font-medium text-muted-foreground">({userData?.rating_count || 0} reviews)</span>
                      <span className="text-xs font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded-md">
                        {profile?.availability || 'Available'}
                      </span>
                    </div>
                  </div>
                  <Link href={portfolioLink} className="hidden sm:flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
                    View Portfolio <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
                
                {profile?.bio && (
                  <p className="text-sm text-foreground mt-4 pt-4 border-t border-border line-clamp-3">
                    {profile.bio}
                  </p>
                )}

                {profile?.skills && profile.skills.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {profile.skills.map((skill: string) => (
                      <span key={skill} className="px-3 py-1 bg-secondary text-xs font-bold text-muted-foreground rounded-lg border border-border">{skill}</span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-card border border-border rounded-3xl p-4 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="relative h-12 w-12 rounded-full bg-secondary flex items-center justify-center text-lg font-bold overflow-hidden shrink-0">
                    {sellerLogo ? <Image src={sellerLogo} alt={sellerName} fill className="object-cover" /> : sellerName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold flex items-center gap-1">{sellerName} {isVerified && <ShieldCheck className="h-4 w-4 text-primary" />}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" /> {profile?.based_city || 'Nigeria'}</p>
                  </div>
                </div>
                {storeLink && (
                  <Link href={storeLink} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold hover:bg-secondary/80 transition-colors">
                    <Store className="h-4 w-4" /> Visit Store
                  </Link>
                )}
              </div>
            )}

            {/* TABS / DESCRIPTION */}
            <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
              <div className="flex border-b border-border">
                <button onClick={() => setActiveTab('description')} className={cn("flex-1 py-4 text-sm font-bold transition-colors", activeTab === 'description' ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:bg-secondary/50")}>
                  {isFreelancer ? 'About This Gig' : 'Description'}
                </button>
                <button onClick={() => setActiveTab('reviews')} className={cn("flex-1 py-4 text-sm font-bold transition-colors", activeTab === 'reviews' ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:bg-secondary/50")}>
                  Reviews ({userData?.rating_count || 0})
                </button>
              </div>
              
              <div className="p-6">
                {activeTab === 'description' && (
                  <div className="prose dark:prose-invert max-w-none text-foreground whitespace-pre-wrap leading-relaxed">
                    {listing.description}
                  </div>
                )}
                {activeTab === 'reviews' && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Star className="h-10 w-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">Reviews will appear here once clients hire and rate this freelancer.</p>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: Sticky Pricing Card (Desktop) */}
          <div className="hidden lg:block">
            <div className="sticky top-24 space-y-4">
              
              {/* TITLE & PRICE (Desktop View) */}
              <div className="mb-6">
                <p className="text-xs font-bold text-primary uppercase tracking-widest mb-2">{listing.category || 'General'}</p>
                <h1 className="text-3xl font-black text-foreground leading-tight mb-2">{listing.title}</h1>
              </div>

              <div className="bg-card border border-border rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-3xl rounded-full pointer-events-none" />
                
                <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-1">{isFreelancer ? 'Starting at' : 'Price'}</p>
                <p className="text-4xl font-black text-foreground mb-4">
                  {listing.price_negotiable ? 'Negotiable' : formatPrice(listing.price, listing.currency)}
                </p>

                {isFreelancer && (
                  <div className="space-y-3 mb-6 bg-secondary/50 p-4 rounded-2xl border border-border">
                    <div className="flex items-center gap-2 text-sm font-medium"><Clock className="h-4 w-4 text-primary" /> Delivery Time: 3-5 Days</div>
                    <div className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 text-primary" /> Unlimited Revisions</div>
                  </div>
                )}

                <div className="space-y-3">
                  <button onClick={handleStartChat} disabled={startingChat} className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-4 font-black text-primary-foreground shadow-lg shadow-primary/20 transition-transform hover:scale-[1.02]">
                    {startingChat ? <Loader2 className="h-5 w-5 animate-spin" /> : isFreelancer ? <Briefcase className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />} 
                    {isFreelancer ? 'Hire Me' : 'Message Seller'}
                  </button>
                  
                  <button onClick={handleShare} className="w-full flex items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-bold hover:bg-secondary transition-colors">
                    <Share2 className="h-4 w-4" /> Share this {isFreelancer ? 'Gig' : 'Listing'}
                  </button>
                </div>
              </div>

              {isFreelancer && (
                <div className="bg-primary/5 border border-primary/20 rounded-3xl p-6">
                  <h4 className="font-bold text-foreground mb-2 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> PrimeMart Guarantee</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">Your payment is protected. You only pay when you are 100% satisfied with the work delivered.</p>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* MOBILE STICKY BOTTOM BAR */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 p-4 bg-background/90 backdrop-blur-xl border-t border-border z-40 flex gap-3 pb-safe">
        <div className="flex flex-col justify-center">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Price</span>
          <span className="text-lg font-black text-foreground">{listing.price_negotiable ? 'Negotiable' : `₦${listing.price.toLocaleString()}`}</span>
        </div>
        <button onClick={handleStartChat} disabled={startingChat} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 font-bold text-primary-foreground shadow-lg active:scale-95 transition-transform">
          {startingChat ? <Loader2 className="h-5 w-5 animate-spin" /> : isFreelancer ? <Briefcase className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />} 
          {isFreelancer ? 'Hire Me' : 'Message Seller'}
        </button>
        <button onClick={handleShare} className="p-3.5 rounded-xl border border-border bg-background"><Share2 className="h-5 w-5" /></button>
      </div>
    </div>
  );
}