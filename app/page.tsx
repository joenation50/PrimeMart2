'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, ChevronRight, Lock, MessageCircle, ShieldCheck, Sparkles, Star, Zap } from 'lucide-react';
import { useState } from 'react';

const previewImage = 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=2070&auto=format&fit=crop';

const steps = [
  {
    number: '01',
    icon: Lock,
    title: 'Create an account.',
    body: 'Sign up in seconds. Buyers browse for free. Sellers pay a flat yearly fee to publish.',
  },
  {
    number: '02',
    icon: Zap,
    title: 'Access the network.',
    body: 'Browse verified sellers, explore curated categories, and find exactly what you need.',
  },
  {
    number: '03',
    icon: MessageCircle,
    title: 'Chat on WhatsApp.',
    body: 'Discover products, make a deal inside PrimeMart, or continue directly with the seller on WhatsApp.',
  },
];

export default function HomePage() {
  const [activeStep, setActiveStep] = useState(0);
  const ActiveIcon = steps[activeStep].icon;

  return (
    <div className="relative overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute left-[-18rem] top-24 h-[34rem] w-[34rem] rounded-full bg-primary/15 blur-[130px]" />
      <div className="pointer-events-none absolute right-[-18rem] top-[42rem] h-[34rem] w-[34rem] rounded-full bg-blue-500/10 blur-[130px]" />

      <section className="relative flex min-h-[calc(100vh-4rem)] items-center overflow-hidden px-4 pb-24 pt-16 sm:px-8 lg:px-16 lg:pt-24">
        <div className="absolute inset-0 bg-grid opacity-25" />
        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-16 lg:grid-cols-[1.02fr_.98fr]">
          <div className="max-w-3xl">
            <div className="animate-slide-up mb-8 inline-flex items-center gap-2 rounded-full glass-card px-5 py-2 text-[10px] font-semibold uppercase tracking-[.18em] text-muted-foreground">
              <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
              Trusted by 342+ sellers in Nigeria
            </div>
            <h1 className="animate-slide-up mb-8 text-6xl font-medium leading-[.9] tracking-[-.08em] sm:text-8xl lg:text-[8.2rem]" style={{ animationDelay: '100ms' }}>
              The quiet your <br />
              <span className="font-serif italic text-primary">best sales</span> need.
            </h1>
            <p className="animate-slide-up mb-10 max-w-xl text-lg leading-relaxed text-muted-foreground" style={{ animationDelay: '180ms' }}>
              PrimeMart is a trusted marketplace for verified sellers and serious buyers. Discover products, make deals in-app, and continue the conversation on WhatsApp when you want a direct connection.
            </p>
            <div className="animate-slide-up flex flex-col gap-4 sm:flex-row" style={{ animationDelay: '260ms' }}>
              <Link href="/signup" className="group flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-4 font-semibold text-primary-foreground shadow-[0_0_0_1px_hsl(var(--primary)/.2),0_0_36px_hsl(var(--primary)/.2)] transition hover:scale-[1.03] hover:shadow-[0_0_0_1px_hsl(var(--primary)/.35),0_0_60px_hsl(var(--primary)/.35)]">
                Request Access <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/login" className="flex items-center justify-center rounded-full glass-card px-8 py-4 font-medium transition hover:bg-secondary">
                Sign In to Browse
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-2xl animate-slide-up lg:mt-12" style={{ animationDelay: '340ms' }}>
            <div className="absolute left-[-1rem] top-16 z-20 hidden animate-float items-center gap-3 rounded-2xl glass-card p-4 shadow-xl sm:flex lg:left-[-2rem]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20"><ShieldCheck className="h-5 w-5 text-primary" /></span>
              <span><span className="block text-xs text-muted-foreground">Seller</span><strong className="text-sm">Verified</strong></span>
            </div>
            <div className="absolute right-[-1rem] top-32 z-20 hidden animate-float items-center gap-3 rounded-2xl glass-card p-4 shadow-xl [animation-delay:1.2s] sm:flex lg:right-[-2rem]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/20"><MessageCircle className="h-5 w-5 text-blue-400" /></span>
              <span><span className="block text-xs text-muted-foreground">Chat</span><strong className="text-sm">WhatsApp</strong></span>
            </div>
            <div className="relative overflow-hidden rounded-3xl border border-border bg-background shadow-2xl shadow-primary/10 transition duration-500 hover:-translate-y-2 hover:rotate-[.5deg]">
              <div className="flex h-10 items-center gap-2 border-b border-border bg-secondary px-4"><span className="h-2 w-2 rounded-full bg-red-400" /><span className="h-2 w-2 rounded-full bg-amber-400" /><span className="h-2 w-2 rounded-full bg-green-400" /><span className="ml-auto font-mono text-[9px] uppercase tracking-widest text-muted-foreground">PrimeMart / Marketplace</span></div>
              <Image src={previewImage} alt="PrimeMart marketplace preview" width={1200} height={720} priority className="h-[22rem] w-full object-cover opacity-90 sm:h-[30rem]" />
            </div>
          </div>
        </div>
      </section>

      <div className="border-y border-border bg-secondary/20 py-5 overflow-hidden">
        <div className="flex w-max animate-marquee items-center gap-12 text-xs font-medium uppercase tracking-[.18em] text-muted-foreground">
          {[1, 2].map((copy) => <div key={copy} className="flex items-center gap-12"><span className="flex items-center gap-2"><Star className="h-4 w-4 text-primary" /> Premium Quality</span><span className="flex items-center gap-2"><Lock className="h-4 w-4 text-primary" /> Secure Access</span><span className="flex items-center gap-2"><Zap className="h-4 w-4 text-primary" /> Instant Contact</span><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Verified Sellers</span><span className="flex items-center gap-2"><MessageCircle className="h-4 w-4 text-primary" /> Direct Deals</span></div>)}
        </div>
      </div>

      <section className="relative mx-auto max-w-7xl px-4 py-28 sm:px-8 lg:px-16 lg:py-40">
        <div className="mb-16 max-w-3xl sm:mb-20">
          <p className="mb-4 font-mono text-xs uppercase tracking-[.2em] text-primary">The process</p>
          <h2 className="text-5xl font-medium leading-[.95] tracking-[-.07em] sm:text-7xl">Built for serious <br /><span className="font-serif italic text-primary">transactions.</span></h2>
          <p className="mt-6 text-lg text-muted-foreground">Three steps to access the exclusive network.</p>
        </div>
        <div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr]">
          <div className="border-t border-border">
            {steps.map((step, index) => <button key={step.number} onClick={() => setActiveStep(index)} className={`flex w-full items-center gap-4 border-b border-border px-1 py-6 text-left transition ${activeStep === index ? 'border-l-2 border-l-primary pl-5 text-foreground' : 'text-muted-foreground hover:pl-4 hover:text-foreground'}`}><span className="font-mono text-xs text-primary">{step.number}</span><span className="flex-1 text-lg font-medium">{step.title}</span><ChevronRight className={`h-5 w-5 transition ${activeStep === index ? 'text-primary' : ''}`} /></button>)}
          </div>
          <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-blue-500/5 p-8 shadow-xl shadow-primary/5 sm:p-12">
            <div className="absolute inset-0 bg-grid opacity-20" />
            <div className="relative"><span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-background shadow-sm"><ActiveIcon className="h-6 w-6 text-primary" /></span><p className="mt-12 font-mono text-xs text-primary">{steps[activeStep].number} / PRIMEMART</p><h3 className="mt-4 text-3xl font-medium tracking-tight">{steps[activeStep].title}</h3><p className="mt-4 max-w-lg leading-relaxed text-muted-foreground">{steps[activeStep].body}</p><Link href="/signup" className="mt-8 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-primary hover:underline">Continue to PrimeMart <ArrowUpRightIcon /></Link></div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden border-y border-border bg-secondary/10 px-4 py-28 sm:px-8 lg:px-16 lg:py-40">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[110px]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1fr_440px]">
          <div><p className="mb-4 font-mono text-xs uppercase tracking-[.2em] text-primary">The offer</p><h2 className="text-5xl font-medium leading-[.95] tracking-[-.07em] sm:text-7xl">One fee. <br /><span className="font-serif italic text-primary">Infinite reach.</span></h2><p className="mt-6 text-lg text-muted-foreground">No commissions. No hidden fees. Just pure selling.</p></div>
          <div className="relative rounded-[2rem] border border-primary/30 bg-background/80 p-8 shadow-2xl shadow-primary/10 backdrop-blur-xl sm:p-10"><span className="absolute right-0 top-0 rounded-bl-2xl bg-primary px-5 py-2 text-xs font-bold tracking-widest text-primary-foreground">SELLER PRO</span><h3 className="mt-3 text-xl font-medium">Seller Plans</h3><div className="mt-4 space-y-1 text-sm"><p className="font-semibold">Starter Plan (Promo): ₦5,000 for 20 listings</p><p className="text-xs text-muted-foreground">(Normally ₦9,000)</p><p>Growth Plan: ₦15,000 for 50 listings.</p><p>Pro Plan: ₦30,000 for 100 listings.</p></div><ul className="my-8 space-y-4 border-y border-border py-7">{['Starter: 20 · Growth: 50 · Pro: 100 listings', 'Direct WhatsApp integration', 'Verified Seller Badge', 'Custom Storefront Page', 'Advanced Analytics'].map((item) => <li key={item} className="flex items-center gap-3 text-sm"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary"><Check className="h-3 w-3" /></span>{item}</li>)}</ul><Link href="/signup" className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 font-semibold text-primary-foreground transition hover:scale-[1.02]">Start Selling Now <ArrowRight className="h-5 w-5" /></Link></div>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl overflow-hidden px-4 py-32 text-center sm:px-8 lg:py-44">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/15 shadow-[inset_0_0_80px_hsl(var(--primary)/.06),0_0_80px_hsl(var(--primary)/.06)]" />
        <p className="relative font-mono text-xs uppercase tracking-[.2em] text-primary">PrimeMart / Nigeria</p><h2 className="relative mt-6 text-5xl font-medium leading-[.95] tracking-[-.08em] sm:text-7xl">Find everything you need<br /><span className="font-serif italic text-primary">right around the corner.</span></h2><p className="relative mx-auto mt-6 max-w-xl text-lg text-muted-foreground">The safest and easiest way to buy and sell within your community.</p><div className="relative mt-9 flex flex-col justify-center gap-4 sm:flex-row"><Link href="/signup" className="flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-4 font-semibold text-primary-foreground transition hover:scale-[1.03]">Get Started <ArrowRight className="h-5 w-5" /></Link><Link href="/marketplace" className="flex items-center justify-center gap-2 rounded-full border border-border px-8 py-4 font-medium transition hover:bg-secondary">Browse Marketplace <ArrowRight className="h-5 w-5" /></Link></div>
      </section>
    </div>
  );
}

function ArrowUpRightIcon() {
  return <ArrowRight className="h-4 w-4" />;
}
