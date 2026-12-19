'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import {
  X, ChevronRight, ChevronLeft, Sparkles, Search, MessageCircle,
  Heart, Flame, Briefcase, Store, ShieldCheck, Zap, Users,
  ShoppingBag, Star, CheckCircle2, ArrowRight, LayoutDashboard,
  Bell, Palette, ImageIcon, BarChart, Repeat2, Globe, Share2,
  DollarSign, Award, Wallet, LifeBuoy, Rocket, PartyPopper,
  TrendingUp, Sun, Moon, Layers, Copy, Tag, Clock, Eye,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Step = {
  icon: any;
  emoji: string;
  title: string;
  body: string;
  color: string;
  bg: string;
  gradient: string;
  badge?: string;
};

type TourRole = 'buyer' | 'seller' | 'freelancer';

type Tour = {
  role: TourRole;
  steps: Step[];
  completion: {
    emoji: string;
    title: string;
    subtitle: string;
    bullets: string[];
    cta: string;
    ctaHref: string;
  };
};

/* ============================================================
   BUYER TOUR — 16 steps
   ============================================================ */
const BUYER_TOUR: Step[] = [
  {
    icon: PartyPopper, emoji: '🎉',
    title: 'Welcome to PrimeMart',
    body: 'Nigeria\'s trusted marketplace to shop, sell, and hire pros — all in one place. Let\'s take a 30-second tour so you know exactly what you can do here.',
    color: 'text-primary', bg: 'bg-primary/10',
    gradient: 'from-primary to-emerald-400',
    badge: 'STEP 1 OF 16',
  },
  {
    icon: Search, emoji: '🔍',
    title: 'Find anything with search',
    body: 'Use the search bar at the top of the Marketplace to search products, stores, or categories. Filter by price range to narrow things down.',
    color: 'text-blue-500', bg: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-cyan-400',
    badge: 'DISCOVERY',
  },
  {
    icon: Layers, emoji: '📂',
    title: 'Browse by category',
    body: 'Tap any category like Fashion, Electronics, or Food to instantly filter the marketplace to what you want to see.',
    color: 'text-purple-500', bg: 'bg-purple-500/10',
    gradient: 'from-purple-500 to-pink-400',
    badge: 'DISCOVERY',
  },
  {
    icon: Eye, emoji: '🖼️',
    title: 'Rich product pages',
    body: 'Every listing shows multiple photos you can swipe through, the seller\'s rating and trust badges, and the exact price. Tap an image to zoom.',
    color: 'text-emerald-500', bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-teal-400',
    badge: 'DETAILS',
  },
  {
    icon: MessageCircle, emoji: '💬',
    title: 'Chat directly with sellers',
    body: 'Tap "Message Seller" to start a chat instantly. You can also send quick questions like "Is this still available?" in one tap.',
    color: 'text-green-500', bg: 'bg-green-500/10',
    gradient: 'from-green-500 to-emerald-400',
    badge: 'COMMUNICATION',
  },
  {
    icon: Heart, emoji: '❤️',
    title: 'Save favorites',
    body: 'Tap the heart icon on any listing to save it. Come back to your Saved Items anytime to see them all in one place.',
    color: 'text-rose-500', bg: 'bg-rose-500/10',
    gradient: 'from-rose-500 to-pink-400',
    badge: 'WISHLIST',
  },
  {
    icon: Bell, emoji: '🔔',
    title: 'Stay updated',
    body: 'Get notified when a seller responds, when your order is confirmed, or when new listings match your interests.',
    color: 'text-amber-500', bg: 'bg-amber-500/10',
    gradient: 'from-amber-500 to-orange-400',
    badge: 'NOTIFICATIONS',
  },
  {
    icon: MessageCircle, emoji: '📨',
    title: 'Your Inbox',
    body: 'All your chats with sellers appear here. Unread messages show a red badge — tap it to jump straight in.',
    color: 'text-blue-500', bg: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-indigo-400',
    badge: 'COMMUNICATION',
  },
  {
    icon: Flame, emoji: '🔥',
    title: 'Local Buzz',
    body: 'See what\'s happening in your community — restock alerts, new arrivals, and real deals from sellers you follow. Like, comment, and repost.',
    color: 'text-orange-500', bg: 'bg-orange-500/10',
    gradient: 'from-orange-500 to-red-400',
    badge: 'SOCIAL',
  },
  {
    icon: Briefcase, emoji: '💼',
    title: 'Hire trusted pros',
    body: 'Looking for a service? Browse Gigs to find freelancers for design, repairs, tech, events, and more — starting at affordable prices.',
    color: 'text-teal-500', bg: 'bg-teal-500/10',
    gradient: 'from-teal-500 to-cyan-400',
    badge: 'SERVICES',
  },
  {
    icon: Store, emoji: '✨',
    title: 'Visit any store',
    body: 'Tap a seller\'s name or logo to see their full store — all their listings, reviews, categories, and a direct chat button.',
    color: 'text-pink-500', bg: 'bg-pink-500/10',
    gradient: 'from-pink-500 to-rose-400',
    badge: 'STORES',
  },
  {
    icon: ShieldCheck, emoji: '🏆',
    title: 'Trust badges',
    body: 'Look for verified sellers, top-rated pros, and fast responders. These badges appear next to seller names and mean real safety for you.',
    color: 'text-primary', bg: 'bg-primary/10',
    gradient: 'from-primary to-lime-400',
    badge: 'TRUST',
  },
  {
    icon: Palette, emoji: '🎨',
    title: 'Dark or light — your call',
    body: 'Switch themes anytime from the menu or top header. PrimeMart looks premium in both modes.',
    color: 'text-indigo-500', bg: 'bg-indigo-500/10',
    gradient: 'from-indigo-500 to-purple-400',
    badge: 'PREFERENCES',
  },
  {
    icon: Rocket, emoji: '🚀',
    title: 'Want to sell instead?',
    body: 'Tap "More" in the menu, then "Become a Seller" — you can start a store or offer freelance services in just a few taps.',
    color: 'text-orange-500', bg: 'bg-orange-500/10',
    gradient: 'from-orange-500 to-amber-400',
    badge: 'SELLER MODE',
  },
  {
    icon: LifeBuoy, emoji: '🆘',
    title: 'Help & support',
    body: 'Stuck anywhere? Tap "Help & Support" in the menu for FAQs, or WhatsApp us directly — we usually reply in minutes.',
    color: 'text-emerald-500', bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-green-400',
    badge: 'SUPPORT',
  },
  {
    icon: CheckCircle2, emoji: '✅',
    title: 'You\'re ready to explore!',
    body: 'That\'s everything you need to know. Time to start shopping — see you in the Marketplace!',
    color: 'text-green-500', bg: 'bg-green-500/10',
    gradient: 'from-green-500 to-emerald-400',
    badge: 'ALL SET',
  },
];

/* ============================================================
   SELLER TOUR — 16 steps
   ============================================================ */
const SELLER_TOUR: Step[] = [
  {
    icon: PartyPopper, emoji: '🎉',
    title: 'Welcome to your Seller Hub',
    body: 'This is your control center. Add products, track performance, manage your store — everything you need to start selling.',
    color: 'text-primary', bg: 'bg-primary/10',
    gradient: 'from-primary to-emerald-400',
    badge: 'STEP 1 OF 16',
  },
  {
    icon: LayoutDashboard, emoji: '📊',
    title: 'Dashboard at a glance',
    body: 'The dashboard shows your active listings, total views, and WhatsApp clicks. Everything you need to know how your store is doing.',
    color: 'text-emerald-500', bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-teal-400',
    badge: 'OVERVIEW',
  },
  {
    icon: ShoppingBag, emoji: '➕',
    title: 'Add your first product',
    body: 'Tap "Add Listing" to create a new product. Fill in the title, price, category, and description — it goes live instantly.',
    color: 'text-blue-500', bg: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-cyan-400',
    badge: 'PRODUCTS',
  },
  {
    icon: ImageIcon, emoji: '📸',
    title: 'Photos that sell',
    body: 'Upload up to 6 photos per listing. Bright, clear photos in natural light sell 5× faster than dim ones. Show the product from multiple angles.',
    color: 'text-purple-500', bg: 'bg-purple-500/10',
    gradient: 'from-purple-500 to-pink-400',
    badge: 'PRO TIP',
  },
  {
    icon: DollarSign, emoji: '💰',
    title: 'Price it right',
    body: 'Mark your listing as "Negotiable" if you\'re open to bargaining — this puts it in our "Hot Deals" carousel. Otherwise set a fixed price.',
    color: 'text-amber-500', bg: 'bg-amber-500/10',
    gradient: 'from-amber-500 to-orange-400',
    badge: 'PRICING',
  },
  {
    icon: Store, emoji: '🏪',
    title: 'Store settings',
    body: 'Go to Settings to set your business name, bio, city, and categories. This is what buyers see when they visit your store.',
    color: 'text-teal-500', bg: 'bg-teal-500/10',
    gradient: 'from-teal-500 to-cyan-400',
    badge: 'STORE PROFILE',
  },
  {
    icon: Palette, emoji: '🎨',
    title: 'Brand color',
    body: 'Pick a theme color from Settings — it becomes your brand\'s signature color across your store page, buttons, and storefront.',
    color: 'text-pink-500', bg: 'bg-pink-500/10',
    gradient: 'from-pink-500 to-rose-400',
    badge: 'BRANDING',
  },
  {
    icon: ImageIcon, emoji: '🖼️',
    title: 'Logo & banner',
    body: 'Upload a logo (shown in chats, listings, and reviews) and a wide banner for your store page. Professional branding = more trust.',
    color: 'text-indigo-500', bg: 'bg-indigo-500/10',
    gradient: 'from-indigo-500 to-purple-400',
    badge: 'BRANDING',
  },
  {
    icon: Star, emoji: '⭐',
    title: 'Earn reviews, build trust',
    body: 'After every deal, buyers can leave a review. Great reviews unlock the Top Rated badge — which brings even more buyers.',
    color: 'text-yellow-500', bg: 'bg-yellow-500/10',
    gradient: 'from-yellow-500 to-amber-400',
    badge: 'REPUTATION',
  },
  {
    icon: BarChart, emoji: '📈',
    title: 'Analytics dashboard',
    body: 'Track views, clicks, and inquiry rates. See which products perform best and double down on what works.',
    color: 'text-blue-500', bg: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-indigo-400',
    badge: 'INSIGHTS',
  },
  {
    icon: MessageCircle, emoji: '💬',
    title: 'Reply fast — win the badge',
    body: 'Respond to buyer messages within an hour to earn the "Fast Responder" badge. Fast replies mean more sales.',
    color: 'text-green-500', bg: 'bg-green-500/10',
    gradient: 'from-green-500 to-emerald-400',
    badge: 'COMMUNICATION',
  },
  {
    icon: Flame, emoji: '🔥',
    title: 'Post on Buzz',
    body: 'Share restock alerts, new arrivals, or special deals on Buzz. Reach buyers who follow your store without them having to visit.',
    color: 'text-orange-500', bg: 'bg-orange-500/10',
    gradient: 'from-orange-500 to-red-400',
    badge: 'MARKETING',
  },
  {
    icon: Globe, emoji: '🔗',
    title: 'Your public store page',
    body: 'You get a shareable link like primemartapp.name.ng/store/[your-slug]. Share it on WhatsApp, Instagram, and TikTok to bring your own customers.',
    color: 'text-pink-500', bg: 'bg-pink-500/10',
    gradient: 'from-pink-500 to-fuchsia-400',
    badge: 'MARKETING',
  },
  {
    icon: Wallet, emoji: '💳',
    title: 'Your subscription plan',
    body: 'Starter: 20 listings · Growth: 50 · Pro: 100. Upgrade anytime from Settings. Higher plans unlock more space to sell.',
    color: 'text-purple-500', bg: 'bg-purple-500/10',
    gradient: 'from-purple-500 to-violet-400',
    badge: 'PLANS',
  },
  {
    icon: TrendingUp, emoji: '🎯',
    title: 'Manage your listings',
    body: 'Mark items as Sold when they\'re gone to free up slots. Keep active listings fresh — inactive items hurt your visibility.',
    color: 'text-emerald-500', bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-green-400',
    badge: 'MANAGEMENT',
  },
  {
    icon: CheckCircle2, emoji: '✅',
    title: 'You\'re ready to sell!',
    body: 'That\'s everything you need to run a successful store on PrimeMart. Time to add your first product!',
    color: 'text-green-500', bg: 'bg-green-500/10',
    gradient: 'from-green-500 to-emerald-400',
    badge: 'ALL SET',
  },
];

/* ============================================================
   FREELANCER TOUR — 16 steps
   ============================================================ */
const FREELANCER_TOUR: Step[] = [
  {
    icon: PartyPopper, emoji: '🎉',
    title: 'Welcome to your Freelancer Hub',
    body: 'Your freelance business is live. Build your portfolio, create gigs, and land clients — all from here.',
    color: 'text-purple-500', bg: 'bg-purple-500/10',
    gradient: 'from-purple-500 to-pink-400',
    badge: 'STEP 1 OF 16',
  },
  {
    icon: Briefcase, emoji: '📁',
    title: 'Build your portfolio',
    body: 'Tap "Manage Portfolio" and add your best past work. Real examples win real clients — no limit on how many you can upload.',
    color: 'text-teal-500', bg: 'bg-teal-500/10',
    gradient: 'from-teal-500 to-cyan-400',
    badge: 'PORTFOLIO',
  },
  {
    icon: Sparkles, emoji: '💼',
    title: 'Create gig packages',
    body: 'Tap "Create Gig" to offer a service with clear pricing — e.g. "I will design a logo for ₦15,000". Each gig is a package clients can book.',
    color: 'text-primary', bg: 'bg-primary/10',
    gradient: 'from-primary to-emerald-400',
    badge: 'SERVICES',
  },
  {
    icon: Clock, emoji: '⚡',
    title: 'Set delivery & revisions',
    body: 'Tell clients exactly how fast you deliver (e.g. 3 days) and how many revisions are included. Clear expectations = happy clients.',
    color: 'text-amber-500', bg: 'bg-amber-500/10',
    gradient: 'from-amber-500 to-orange-400',
    badge: 'GIG SETUP',
  },
  {
    icon: Tag, emoji: '🏷️',
    title: 'Tag your tech stack',
    body: 'Add tags to your gigs — React, Figma, Python, whatever applies. Clients searching for those skills will find your gig faster.',
    color: 'text-blue-500', bg: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-cyan-400',
    badge: 'DISCOVERY',
  },
  {
    icon: Globe, emoji: '🌐',
    title: 'Your public portfolio page',
    body: 'You get a shareable PrimeMart link like primemartapp.name.ng/pro/[your-slug]. It shows your bio, skills, portfolio, and active gigs.',
    color: 'text-purple-500', bg: 'bg-purple-500/10',
    gradient: 'from-purple-500 to-pink-400',
    badge: 'YOUR LINK',
  },
  {
    icon: Share2, emoji: '🔗',
    title: 'Share it everywhere',
    body: 'Copy your portfolio link and put it in your WhatsApp bio, Instagram, TikTok, and email signature. Clients book you directly from there.',
    color: 'text-pink-500', bg: 'bg-pink-500/10',
    gradient: 'from-pink-500 to-rose-400',
    badge: 'MARKETING',
  },
  {
    icon: DollarSign, emoji: '💵',
    title: 'Set your hourly rate',
    body: 'From Settings, add your hourly rate. Clients see it on your profile — it helps pre-qualify people who can afford you.',
    color: 'text-emerald-500', bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500 to-green-400',
    badge: 'PRICING',
  },
  {
    icon: Award, emoji: '🛠️',
    title: 'Skills & languages',
    body: 'List your skills (e.g. "React, Node, UI/UX") and languages (e.g. "English, Yoruba"). Complete profiles rank 3× higher in search.',
    color: 'text-yellow-500', bg: 'bg-yellow-500/10',
    gradient: 'from-yellow-500 to-amber-400',
    badge: 'PROFILE',
  },
  {
    icon: CheckCircle2, emoji: '🟢',
    title: 'Availability status',
    body: 'Set yourself "Available Now", "Busy (Limited Slots)", or "Unavailable". Clients see this live — no more missed opportunities.',
    color: 'text-green-500', bg: 'bg-green-500/10',
    gradient: 'from-green-500 to-emerald-400',
    badge: 'STATUS',
  },
  {
    icon: Star, emoji: '⭐',
    title: 'Earn reviews',
    body: 'After completing a gig, clients leave reviews. Great reviews unlock "Top Rated" and "Trusted" badges — real client magnets.',
    color: 'text-amber-500', bg: 'bg-amber-500/10',
    gradient: 'from-amber-500 to-orange-400',
    badge: 'REPUTATION',
  },
  {
    icon: ShieldCheck, emoji: '🏆',
    title: 'Trust badges',
    body: 'Complete profiles earn Verified, Top Rated, Fast Responder, and Power Seller badges. They show up next to your name everywhere.',
    color: 'text-primary', bg: 'bg-primary/10',
    gradient: 'from-primary to-lime-400',
    badge: 'TRUST',
  },
  {
    icon: MessageCircle, emoji: '💬',
    title: 'Reply fast, win clients',
    body: 'Respond within an hour to earn "Fast Responder". Clients prefer freelancers who reply quickly — it\'s often the deciding factor.',
    color: 'text-blue-500', bg: 'bg-blue-500/10',
    gradient: 'from-blue-500 to-indigo-400',
    badge: 'COMMUNICATION',
  },
  {
    icon: Flame, emoji: '🔥',
    title: 'Post on Buzz',
    body: 'Share your latest work on Buzz to get discovered. Posts about client projects build trust and attract new clients.',
    color: 'text-orange-500', bg: 'bg-orange-500/10',
    gradient: 'from-orange-500 to-red-400',
    badge: 'MARKETING',
  },
  {
    icon: Repeat2, emoji: '🔄',
    title: 'Switch to store mode',
    body: 'Want to also sell physical products? Go to Settings → "Switch Account Mode". Admin approval takes under 24h.',
    color: 'text-teal-500', bg: 'bg-teal-500/10',
    gradient: 'from-teal-500 to-cyan-400',
    badge: 'FLEXIBILITY',
  },
  {
    icon: CheckCircle2, emoji: '✅',
    title: 'You\'re ready to freelance!',
    body: 'That\'s everything you need to run a profitable freelance business on PrimeMart. Time to add your first portfolio item!',
    color: 'text-green-500', bg: 'bg-green-500/10',
    gradient: 'from-green-500 to-emerald-400',
    badge: 'ALL SET',
  },
];

/* ============================================================
   Completion screens per role
   ============================================================ */
const COMPLETIONS: Record<TourRole, Tour['completion']> = {
  buyer: {
    emoji: '🎉',
    title: 'Welcome to PrimeMart!',
    subtitle: 'Your account is ready. Start exploring.',
    bullets: [
      'Search millions of products',
      'Chat directly with sellers',
      'Save favorites & hire pros',
      'Discover local Buzz',
    ],
    cta: 'Start Shopping',
    ctaHref: '/marketplace',
  },
  seller: {
    emoji: '🚀',
    title: 'Your store is live!',
    subtitle: 'Time to start selling.',
    bullets: [
      'Add your first product',
      'Track views & clicks',
      'Build trust with reviews',
      'Grow your brand',
    ],
    cta: 'Open Dashboard',
    ctaHref: '/seller',
  },
  freelancer: {
    emoji: '🎨',
    title: 'Your freelance business is live!',
    subtitle: 'Land your first client.',
    bullets: [
      'Upload portfolio work',
      'Create gig packages',
      'Share your profile link',
      'Win clients faster',
    ],
    cta: 'Open Freelancer Hub',
    ctaHref: '/seller',
  },
};

const getTour = (role: TourRole): Tour => ({
  role,
  steps: role === 'freelancer' ? FREELANCER_TOUR : role === 'seller' ? SELLER_TOUR : BUYER_TOUR,
  completion: COMPLETIONS[role],
});

const STORAGE_KEY = (role: TourRole) => `primemart_tour_${role}`;

/* ============================================================
   Component
   ============================================================ */
export function OnboardingTour() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [tour, setTour] = useState<Tour | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [stage, setStage] = useState<'tour' | 'complete'>('tour');
  const [animating, setAnimating] = useState(false);
  const loadedRef = useRef(false);

  const loadTour = useCallback(async (): Promise<Tour | null> => {
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: profile } = await supabase
      .from('users')
      .select('role, account_mode, seller_status')
      .eq('id', user.id)
      .single();

    if (!profile) return null;

    const isSeller = profile.role === 'seller';
    const isFreelancer = profile.account_mode === 'freelancer';

    if (isSeller && profile.seller_status === 'active') {
      return getTour(isFreelancer ? 'freelancer' : 'seller');
    }
    if (profile.role === 'buyer') {
      return getTour('buyer');
    }
    return null; // admin or unknown — no tour
  }, []);

  // Initial load
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;

    let cancelled = false;
    (async () => {
      try {
        // Wait for signup/login redirect to settle
        await new Promise((r) => setTimeout(r, 900));
        if (cancelled) return;

        const loaded = await loadTour();
        if (!loaded || cancelled) return;

        const done = typeof window !== 'undefined'
          ? localStorage.getItem(STORAGE_KEY(loaded.role))
          : null;
        if (done === 'done') return;

        setTour(loaded);
        setStepIndex(0);
        setStage('tour');
        setVisible(true);
      } catch {
        /* ignore */
      }
    })();
    return () => { cancelled = true; };
  }, [loadTour]);

  // Restart event listener
  useEffect(() => {
    function handleRestart() {
      loadedRef.current = false;
      loadTour().then((loaded) => {
        if (!loaded) return;
        try {
          localStorage.removeItem(STORAGE_KEY(loaded.role));
        } catch { /* ignore */ }
        setTour(loaded);
        setStepIndex(0);
        setStage('tour');
        setVisible(true);
      });
    }
    window.addEventListener('primemart:restart-tour', handleRestart);
    return () => window.removeEventListener('primemart:restart-tour', handleRestart);
  }, [loadTour]);

  function finish() {
    if (tour) {
      try { localStorage.setItem(STORAGE_KEY(tour.role), 'done'); } catch { /* ignore */ }
    }
    setVisible(false);
  }

  function next() {
    if (!tour) return;
    if (stage === 'complete') {
      finish();
      router.push(tour.completion.ctaHref);
      return;
    }
    if (stepIndex < tour.steps.length - 1) {
      setAnimating(true);
      setStepIndex((i) => i + 1);
      setTimeout(() => setAnimating(false), 240);
    } else {
      // Move to completion screen
      setAnimating(true);
      setTimeout(() => {
        setStage('complete');
        setAnimating(false);
      }, 200);
    }
  }

  function prev() {
    if (stage === 'complete') {
      setStage('tour');
      return;
    }
    if (stepIndex > 0) {
      setAnimating(true);
      setStepIndex((i) => i - 1);
      setTimeout(() => setAnimating(false), 240);
    }
  }

  if (!visible || !tour) return null;

  const isComplete = stage === 'complete';

  return (
    <>
      <style jsx global>{`
        @keyframes tour-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes tour-confetti-fall {
          0% { transform: translateY(-100vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        @keyframes tour-shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes tour-pulse-ring {
          0% { transform: scale(0.9); opacity: 0.5; }
          70% { transform: scale(1.3); opacity: 0; }
          100% { transform: scale(1.3); opacity: 0; }
        }
        @keyframes tour-bounce-in {
          0% { transform: scale(0) rotate(-180deg); opacity: 0; }
          60% { transform: scale(1.1) rotate(10deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes tour-sparkle {
          0%, 100% { transform: scale(0) rotate(0deg); opacity: 0; }
          50% { transform: scale(1) rotate(180deg); opacity: 1; }
        }
        .tour-float { animation: tour-float 3s ease-in-out infinite; }
        .tour-pulse-ring { animation: tour-pulse-ring 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite; }
        .tour-bounce-in { animation: tour-bounce-in 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .tour-sparkle { animation: tour-sparkle 2.5s ease-in-out infinite; }
        .tour-shimmer {
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255, 255, 255, 0.4) 50%,
            transparent 100%
          );
          background-size: 200% 100%;
          animation: tour-shimmer 1.8s linear infinite;
        }
      `}</style>

      <div
        className="fixed inset-0 z-[400] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md animate-in fade-in duration-300"
        role="dialog"
        aria-modal="true"
      >
        {isComplete ? (
          /* ==================== COMPLETION SCREEN ==================== */
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-card via-card to-primary/5 shadow-2xl animate-in zoom-in-95 duration-500">
            {/* Confetti particles */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {Array.from({ length: 40 }).map((_, i) => {
                const colors = ['bg-primary', 'bg-amber-400', 'bg-blue-400', 'bg-pink-400', 'bg-purple-400', 'bg-emerald-400'];
                const color = colors[i % colors.length];
                const left = `${(i * 13 + 5) % 100}%`;
                const delay = `${(i % 10) * 0.15}s`;
                const duration = `${2.5 + (i % 5) * 0.5}s`;
                const size = i % 4 === 0 ? 'h-2 w-2' : i % 4 === 1 ? 'h-1.5 w-3' : i % 4 === 2 ? 'h-1 w-1' : 'h-2 w-1.5';
                return (
                  <div
                    key={i}
                    className={cn('absolute rounded-sm', color, size)}
                    style={{
                      left,
                      animation: `tour-confetti-fall ${duration} ${delay} ease-in infinite`,
                      top: '-10%',
                    }}
                  />
                );
              })}
            </div>

            <div className="relative px-6 pt-10 pb-6 text-center">
              {/* Big celebration icon */}
              <div className="relative mx-auto mb-6 h-24 w-24">
                <div className="tour-pulse-ring absolute inset-0 rounded-full bg-primary/40" />
                <div className="tour-pulse-ring absolute inset-0 rounded-full bg-primary/40" style={{ animationDelay: '0.5s' }} />
                <div className="tour-bounce-in relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-primary to-emerald-400 text-5xl shadow-2xl shadow-primary/40">
                  {tour.completion.emoji}
                </div>
                {/* Sparkles around */}
                {[
                  { top: '-10%', left: '10%', delay: '0s' },
                  { top: '5%', right: '5%', delay: '0.6s' },
                  { bottom: '5%', left: '15%', delay: '1.2s' },
                  { bottom: '0%', right: '10%', delay: '0.9s' },
                ].map((pos, i) => (
                  <div
                    key={i}
                    className="tour-sparkle absolute text-lg"
                    style={{
                      ...pos,
                      animationDelay: pos.delay,
                    }}
                  >
                    ✨
                  </div>
                ))}
              </div>

              <h2 className={cn(
                'mb-2 bg-gradient-to-r bg-clip-text text-2xl font-black leading-tight tracking-tight text-transparent sm:text-3xl',
                tour.completion.title.includes('store') || tour.completion.title.includes('freelance')
                  ? 'from-primary via-emerald-400 to-lime-400'
                  : 'from-primary via-emerald-500 to-cyan-400'
              )}>
                {tour.completion.title}
              </h2>
              <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
                {tour.completion.subtitle}
              </p>

              {/* Quick-start bullets */}
              <div className="mb-6 space-y-2 text-left">
                {tour.completion.bullets.map((b, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl border border-border bg-card/50 px-3 py-2.5 backdrop-blur-sm"
                    style={{ animation: `tour-bounce-in 0.5s ${0.1 + i * 0.1}s cubic-bezier(0.34, 1.56, 0.64, 1) both` }}
                  >
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">{b}</span>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <button
                onClick={next}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-emerald-500 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-primary/30 transition-all hover:scale-[1.02] hover:shadow-xl hover:shadow-primary/40 active:scale-95"
              >
                {tour.completion.cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>

              <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Restart this tour anytime from Settings
              </p>
            </div>
          </div>

        ) : (
          /* ==================== TOUR STEP CARD ==================== */
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-border bg-card shadow-2xl animate-in zoom-in-95 duration-300">

            {/* Progress bar */}
            <div className="absolute inset-x-0 top-0 h-1 bg-secondary">
              <div
                className="relative h-full overflow-hidden bg-gradient-to-r from-primary to-emerald-400 transition-all duration-500 ease-out"
                style={{ width: `${((stepIndex + 1) / tour.steps.length) * 100}%` }}
              >
                <div className="tour-shimmer absolute inset-0" />
              </div>
            </div>

            {/* Skip */}
            <button
              onClick={finish}
              className="absolute right-3 top-3 z-10 rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              aria-label="Skip tour"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="px-6 pb-6 pt-12">
              {/* Badge */}
              {tour.steps[stepIndex].badge && (
                <div className="mb-4 flex justify-center">
                  <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-primary">
                    {tour.steps[stepIndex].badge}
                  </span>
                </div>
              )}

              {/* Icon */}
              <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center">
                <div className={cn(
                  'tour-float absolute inset-0 rounded-[2rem] transition-all duration-300',
                  tour.steps[stepIndex].bg,
                  animating ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
                )} />
                <div className="relative flex h-16 w-16 items-center justify-center">
                  {(() => {
                    const Icon = tour.steps[stepIndex].icon;
                    return (
                      <Icon
                        className={cn(
                          'h-10 w-10 transition-all duration-300',
                          tour.steps[stepIndex].color,
                          animating ? 'scale-0 -rotate-45 opacity-0' : 'scale-100 rotate-0 opacity-100'
                        )}
                        strokeWidth={1.8}
                      />
                    );
                  })()}
                </div>
              </div>

              {/* Content */}
              <div className={cn(
                'text-center transition-all duration-300',
                animating ? 'translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
              )}>
                <h2 className={cn(
                  'mb-2 bg-gradient-to-r bg-clip-text text-xl font-black leading-tight tracking-tight text-transparent sm:text-2xl',
                  tour.steps[stepIndex].gradient
                )}>
                  {tour.steps[stepIndex].title}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {tour.steps[stepIndex].body}
                </p>
              </div>

              {/* Progress dots */}
              <div className="mt-6 flex justify-center gap-1">
                {tour.steps.map((_, i) => (
                  <div
                    key={i}
                    className={cn(
                      'h-1.5 rounded-full transition-all duration-300',
                      i === stepIndex
                        ? 'w-6 bg-primary'
                        : i < stepIndex
                          ? 'w-1.5 bg-primary/60'
                          : 'w-1.5 bg-border'
                    )}
                  />
                ))}
              </div>

              {/* Step counter */}
              <p className="mt-3 text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Step {stepIndex + 1} of {tour.steps.length}
              </p>
            </div>

            {/* Buttons */}
            <div className="flex items-center gap-2 border-t border-border bg-secondary/40 px-4 py-3">
              {stepIndex > 0 ? (
                <button
                  onClick={prev}
                  className="flex items-center justify-center gap-1 rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-bold text-foreground transition-all hover:bg-secondary active:scale-95 sm:px-4 sm:text-sm"
                >
                  <ChevronLeft className="h-4 w-4" /> Back
                </button>
              ) : (
                <button
                  onClick={finish}
                  className="flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold text-muted-foreground transition-colors hover:bg-secondary sm:text-sm"
                >
                  Skip tour
                </button>
              )}

              <button
                onClick={next}
                className={cn(
                  'group flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-black text-white shadow-lg transition-all hover:scale-[1.02] active:scale-95 sm:px-4 sm:text-sm',
                  stepIndex === tour.steps.length - 1
                    ? 'bg-gradient-to-r from-emerald-500 to-green-500 shadow-emerald-500/30'
                    : 'bg-primary shadow-primary/20 hover:bg-primary/90'
                )}
              >
                {stepIndex === tour.steps.length - 1 ? (
                  <>Finish <Sparkles className="h-4 w-4" /></>
                ) : (
                  <>Next <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}