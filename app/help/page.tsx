'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Search, ChevronDown, MessageCircle, Mail, HelpCircle,
  ShoppingBag, Store, CreditCard, User, Briefcase, Flame,
  ShieldCheck, Sparkles, X, BookOpen, Clock, CheckCircle2,
  LifeBuoy, AlertCircle, ExternalLink, Phone,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type FAQ = {
  q: string;
  a: string;
  category: string;
};

type Category = {
  id: string;
  label: string;
  icon: any;
  color: string;
};

const CATEGORIES: Category[] = [
  { id: 'all',      label: 'All',        icon: HelpCircle,   color: 'text-foreground' },
  { id: 'buying',   label: 'Buying',     icon: ShoppingBag,  color: 'text-blue-500' },
  { id: 'selling',  label: 'Selling',    icon: Store,        color: 'text-orange-500' },
  { id: 'payments', label: 'Payments',   icon: CreditCard,   color: 'text-emerald-500' },
  { id: 'account',  label: 'Account',    icon: User,         color: 'text-purple-500' },
  { id: 'gigs',     label: 'Gigs',       icon: Briefcase,    color: 'text-teal-500' },
  { id: 'buzz',     label: 'Buzz',       icon: Flame,        color: 'text-rose-500' },
];

const FAQS: FAQ[] = [
  /* BUYING */
  {
    category: 'buying',
    q: 'How do I buy an item on PrimeMart?',
    a: 'Browse the Marketplace, tap the item you want, then tap "Message Seller" to chat directly. Agree on price and delivery, then complete the transaction. PrimeMart connects buyers and sellers directly — you handle payment between yourselves for now.',
  },
  {
    category: 'buying',
    q: 'How do I contact a seller?',
    a: 'On any listing or store page, tap the "Message Seller" button. If you have not chatted with them before, a new chat is created automatically. You can also tap "Chat on WhatsApp" for direct WhatsApp messaging.',
  },
  {
    category: 'buying',
    q: 'How do I save an item for later?',
    a: 'Tap the heart icon on any listing card or on the listing detail page. Saved items appear in your profile under "Saved Items" — accessible from the menu.',
  },
  {
    category: 'buying',
    q: 'How do I report a suspicious listing or seller?',
    a: 'On the listing page, tap "Report this listing" at the bottom. You can also report from a store page. Our admin team reviews all reports within 24 hours.',
  },
  {
    category: 'buying',
    q: 'Can I trust every seller on PrimeMart?',
    a: 'Sellers with a green "Verified" badge have been reviewed and approved by our admin team. Look for the shield icon next to the seller name. You can also check their rating, review count, and how long they have been on PrimeMart.',
  },

  /* SELLING */
  {
    category: 'selling',
    q: 'How do I become a seller on PrimeMart?',
    a: 'Sign up as a buyer first, then go to /become-seller and choose "Sell Products" or "Offer Services". Pick a subscription plan, submit your business details and payment proof, and wait for admin approval (usually under 24 hours).',
  },
  {
    category: 'selling',
    q: 'What are the subscription plans?',
    a: 'We have 3 plans for store owners: Starter (₦5,000/year — 20 listings), Growth (₦15,000/year — 50 listings), and Pro (₦30,000/year — 100 listings). Freelancers have a single pass at ₦1,000/year — 10 active gigs + unlimited portfolio items.',
  },
  {
    category: 'selling',
    q: 'How many listings can I post?',
    a: 'Your limit depends on your plan — Starter: 20, Growth: 50, Pro: 100. Freelancers can post 10 gigs. You can upgrade anytime from your seller dashboard.',
  },
  {
    category: 'selling',
    q: 'How do I add a new product or gig?',
    a: 'From your dashboard, tap "Add Listing" (for store owners) or "Create Gig" (for freelancers). Add at least one photo, title, price, category, and description. Your listing goes live immediately if your account is active.',
  },
  {
    category: 'selling',
    q: 'My account status says "pending" — what does that mean?',
    a: 'It means your payment proof has been submitted and is being reviewed by our admin team. This usually takes under 24 hours. You will be notified once approved and your account becomes active.',
  },

  /* PAYMENTS */
  {
    category: 'payments',
    q: 'What payment methods do you accept?',
    a: 'We accept bank transfers to our Moniepoint account (Nwankwo Uzo Joseph — 08075771583). After transferring, upload the payment screenshot in the vendor application form and enter the reference number if you have one.',
  },
  {
    category: 'payments',
    q: 'How long does payment approval take?',
    a: 'Admin reviews all payment submissions within 24 hours. Most are approved within 2–6 hours during business hours. You will see your account status change from "pending" to "active" once approved.',
  },
  {
    category: 'payments',
    q: 'What if my payment is rejected?',
    a: 'If your payment proof is rejected, you will receive a notification and can resubmit from the paywall page. Common reasons for rejection: blurry screenshot, wrong amount, or invalid reference. You do not lose your money — just resubmit correctly.',
  },
  {
    category: 'payments',
    q: 'Can I get a refund?',
    a: 'Subscription payments are non-refundable once your account has been activated. If your account has not been activated yet, please contact support immediately via WhatsApp for assistance.',
  },

  /* ACCOUNT */
  {
    category: 'account',
    q: 'How do I reset my password?',
    a: 'Tap "Forgot password?" on the sign-in page, enter your email, and follow the link we send. If you do not receive the email, contact our admin team on WhatsApp — they can generate a reset link for you directly.',
  },
  {
    category: 'account',
    q: 'I cannot log in — what should I do?',
    a: 'Double-check your email and password. If the password is forgotten, use the reset flow. If you see "Account pending" — that means your seller application is under review. If you still can not log in, contact support on WhatsApp.',
  },
  {
    category: 'account',
    q: 'How do I change my account type (Store ↔ Freelancer)?',
    a: 'From your seller dashboard, tap "Settings" and scroll to the "Switch Account Mode" section. Enter a reason, submit the request, and wait for admin approval. Your existing listings are preserved while switching.',
  },
  {
    category: 'account',
    q: 'How do I delete my account?',
    a: 'Contact support on WhatsApp or email with your account details. We will review your request and delete your account within 48 hours. Note: active subscriptions are not refunded.',
  },

  /* GIGS */
  {
    category: 'gigs',
    q: 'What is a Gig on PrimeMart?',
    a: 'A Gig is a service offering — like a freelance package. Freelancers post gigs with a fixed starting price, delivery time, and revisions included. Buyers browse gigs, message freelancers, and agree on the final scope.',
  },
  {
    category: 'gigs',
    q: 'How do I become a freelancer?',
    a: 'Go to /become-seller, choose "Offer Services", pay the ₦1,000/year freelancer pass, and wait for admin approval. Once approved, your dashboard becomes a "Freelancer Hub" with portfolio management and gig creation.',
  },
  {
    category: 'gigs',
    q: 'How do I build my portfolio?',
    a: 'From your Freelancer Hub, tap "Manage Portfolio". You can add past work with images, descriptions, live project URLs, and video demos. Your portfolio has no limit — upload as many items as you want.',
  },
  {
    category: 'gigs',
    q: 'How does my public portfolio page work?',
    a: 'Every freelancer gets a public profile at primemartapp.name.ng/pro/[their-slug]. It shows their bio, skills, past work, active gigs, and an "Hire Me" button. Share this link on social media or in your WhatsApp bio.',
  },

  /* BUZZ */
  {
    category: 'buzz',
    q: 'What is Buzz?',
    a: 'Buzz is PrimeMart social feed. Post updates, restock alerts, or community questions. Like, comment, repost, and bookmark other people posts — like a local social network inside the marketplace.',
  },
  {
    category: 'buzz',
    q: 'How do I post on Buzz?',
    a: 'Tap the "+" floating button on the Buzz page. Add text, an image, or a colorful gradient background. You can also tag friends with @mentions and add hashtags with #.',
  },
  {
    category: 'buzz',
    q: 'How do I report inappropriate content?',
    a: 'On any Buzz post, tap the three-dot menu and choose "Report". Our admin team reviews all reports within 24 hours. Serious violations result in a permanent ban.',
  },
];

export default function HelpPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return FAQS.filter((faq) => {
      const matchesCategory = activeCategory === 'all' || faq.category === activeCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        faq.q.toLowerCase().includes(query) ||
        faq.a.toLowerCase().includes(query)
      );
    });
  }, [search, activeCategory]);

  function toggle(index: number) {
    setOpenIndex(openIndex === index ? null : index);
  }

  return (
    <div className="min-h-screen bg-background pb-32">

      {/* ==== HERO ==== */}
      <div className="relative overflow-hidden border-b border-border/50 bg-gradient-to-br from-primary via-primary/90 to-emerald-950 px-4 pb-8 pt-6 sm:px-6">
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay pointer-events-none" />
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />

        <div className="relative mx-auto max-w-3xl">
          <button
            onClick={() => router.back()}
            className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md border border-white/20 hover:bg-white/20 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>

          <div className="flex items-start gap-3 mb-2">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 backdrop-blur-md border border-white/20">
              <LifeBuoy className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white tracking-tight sm:text-3xl">
                Help & Support
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Find answers fast. If you cannot find what you need, we are one tap away.
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative mt-6 flex items-center h-12 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md focus-within:bg-white/15 transition-colors">
            <Search className="absolute left-4 h-5 w-5 text-white/70" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search help topics..."
              className="w-full h-full bg-transparent pl-12 pr-10 text-sm text-white placeholder:text-white/60 focus:outline-none"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 rounded-full p-1 bg-white/20 hover:bg-white/30"
              >
                <X className="h-3.5 w-3.5 text-white" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">

        {/* ==== QUICK ACTIONS ==== */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link
            href="https://wa.me/2348075771583"
            target="_blank"
            rel="noreferrer"
            className="group flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-center shadow-sm hover:border-green-500/40 hover:bg-green-500/5 transition-all"
          >
            <div className="grid h-11 w-11 place-items-center rounded-full bg-[#25D366]/10 text-[#25D366] group-hover:scale-110 transition-transform">
              <MessageCircle className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-foreground">WhatsApp Us</span>
            <span className="text-[10px] text-muted-foreground">Fastest reply</span>
          </Link>

          <Link
            href="mailto:joenation98@gmail.com"
            className="group flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-center shadow-sm hover:border-primary/40 hover:bg-primary/5 transition-all"
          >
            <div className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary group-hover:scale-110 transition-transform">
              <Mail className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-foreground">Email Us</span>
            <span className="text-[10px] text-muted-foreground">Within 24h</span>
          </Link>

          <Link
            href="/messages"
            className="group flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-center shadow-sm hover:border-blue-500/40 hover:bg-blue-500/5 transition-all"
          >
            <div className="grid h-11 w-11 place-items-center rounded-full bg-blue-500/10 text-blue-500 group-hover:scale-110 transition-transform">
              <MessageCircle className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-foreground">In-App Chat</span>
            <span className="text-[10px] text-muted-foreground">With admin</span>
          </Link>

          <Link
            href="/report"
            className="group flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-center shadow-sm hover:border-red-500/40 hover:bg-red-500/5 transition-all"
          >
            <div className="grid h-11 w-11 place-items-center rounded-full bg-red-500/10 text-red-500 group-hover:scale-110 transition-transform">
              <AlertCircle className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-foreground">Report Issue</span>
            <span className="text-[10px] text-muted-foreground">Fraud, abuse</span>
          </Link>
        </div>

        {/* ==== CATEGORY PILLS ==== */}
        <div className="mb-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex gap-2 pb-2">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => { setActiveCategory(cat.id); setOpenIndex(null); }}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition-all',
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                      : 'border-border bg-card text-foreground hover:bg-secondary'
                  )}
                >
                  <Icon className={cn('h-3.5 w-3.5', isActive ? 'text-primary-foreground' : cat.color)} />
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ==== FAQ LIST ==== */}
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card p-10 text-center shadow-sm">
            <Search className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
            <h3 className="text-base font-bold text-foreground mb-1">No matching answers</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Try a different search term, or contact us directly below.
            </p>
            <button
              onClick={() => { setSearch(''); setActiveCategory('all'); }}
              className="rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((faq, i) => {
              const isOpen = openIndex === i;
              const cat = CATEGORIES.find((c) => c.id === faq.category);
              const CatIcon = cat?.icon || HelpCircle;
              return (
                <div
                  key={`${faq.category}-${i}`}
                  className={cn(
                    'overflow-hidden rounded-2xl border bg-card transition-all',
                    isOpen ? 'border-primary/40 shadow-md' : 'border-border shadow-sm hover:border-primary/20'
                  )}
                >
                  <button
                    onClick={() => toggle(i)}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-secondary/30"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary', cat?.color)}>
                        <CatIcon className="h-4 w-4" />
                      </div>
                      <span className={cn(
                        'min-w-0 break-words text-sm font-bold transition-colors',
                        isOpen ? 'text-primary' : 'text-foreground'
                      )}>
                        {faq.q}
                      </span>
                    </div>
                    <ChevronDown
                      className={cn(
                        'h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200',
                        isOpen && 'rotate-180 text-primary'
                      )}
                    />
                  </button>

                  {isOpen && (
                    <div className="animate-in fade-in slide-in-from-top-1 duration-200 border-t border-border bg-secondary/20 px-4 py-4">
                      <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                        {faq.a}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ==== STILL NEED HELP ==== */}
        <div className="mt-10 relative overflow-hidden rounded-3xl border border-primary/20 bg-primary/5 p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative">
            <div className="mb-3 flex items-center gap-2">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-md">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-foreground">Still need help?</h3>
                <p className="text-xs text-muted-foreground">Our team typically replies within minutes on WhatsApp</p>
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <a
                href="https://wa.me/2348075771583?text=Hi%20PrimeMart%20Support%2C%20I%20need%20help%20with..."
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-md hover:bg-[#20bd5a] transition-colors"
              >
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp Support</span>
                </div>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <a
                href="mailto:joenation98@gmail.com"
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-bold text-foreground shadow-sm hover:bg-secondary transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  <span>Email Support</span>
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </a>
            </div>

            <div className="mt-5 flex items-center gap-2 rounded-xl border border-border/50 bg-background/60 p-3">
              <Clock className="h-4 w-4 shrink-0 text-primary" />
              <p className="text-xs text-muted-foreground">
                <span className="font-bold text-foreground">Support hours:</span> Mon–Sat, 8am–10pm WAT
              </p>
            </div>
          </div>
        </div>

        {/* ==== POPULAR LINKS ==== */}
        <div className="mt-8">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-foreground">
            <BookOpen className="h-4 w-4 text-primary" /> Popular pages
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { href: '/marketplace', label: 'Browse Marketplace', icon: ShoppingBag, color: 'text-blue-500' },
              { href: '/gigs', label: 'Explore Gigs', icon: Briefcase, color: 'text-teal-500' },
              { href: '/buzz', label: 'Visit Buzz', icon: Flame, color: 'text-orange-500' },
              { href: '/become-seller', label: 'Become a Seller', icon: Store, color: 'text-emerald-500' },
              { href: '/buyer/favorites', label: 'My Saved Items', icon: CheckCircle2, color: 'text-pink-500' },
              { href: '/terms', label: 'Terms of Service', icon: ShieldCheck, color: 'text-purple-500' },
            ].map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-sm hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={cn('grid h-9 w-9 place-items-center rounded-lg bg-secondary', link.color)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                      {link.label}
                    </span>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* ==== FOOTER TAG ==== */}
        <div className="mt-8 text-center">
          <p className="text-xs text-muted-foreground">
            <Sparkles className="inline h-3 w-3 text-primary mr-1" />
            PrimeMart Support · Shopping at its prime.
          </p>
        </div>
      </div>
    </div>
  );
}