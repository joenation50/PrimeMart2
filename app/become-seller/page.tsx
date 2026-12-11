'use client';

import { useState } from 'react';
import { Store, Briefcase, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

export default function BecomeSellerPage() {
  const router = useRouter();
  const [selected, setSelected] = useState<'store' | 'freelancer' | null>(null);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center py-12 px-4 pb-32">
      <div className="max-w-3xl w-full text-center mb-10">
        <h1 className="text-3xl md:text-5xl font-black tracking-tight mb-4">How do you want to earn on <span className="text-primary">PrimeMart?</span></h1>
        <p className="text-muted-foreground text-sm md:text-base max-w-xl mx-auto">Choose your path. You can always request to switch later from your settings.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 w-full max-w-4xl">
        <div onClick={() => setSelected('store')} className={cn("relative cursor-pointer group rounded-[2rem] border-2 p-8 transition-all duration-300 flex flex-col", selected === 'store' ? "border-primary bg-primary/5 shadow-2xl scale-[1.02]" : "border-border bg-card hover:border-primary/50 hover:shadow-xl")}>
          <div className="h-16 w-16 rounded-2xl bg-orange-500/10 flex items-center justify-center mb-6"><Store className="h-8 w-8 text-orange-500" /></div>
          <h2 className="text-2xl font-black mb-2">Sell Products</h2>
          <p className="text-sm text-muted-foreground mb-6 flex-1">Perfect for physical goods, electronics, fashion, and local inventory. Build a storefront and sell directly.</p>
          <ul className="space-y-3 mb-8">
            {['Create a custom Storefront', 'List up to 20+ Products', 'WhatsApp & In-App Checkout'].map(feature => <li key={feature} className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 text-orange-500" /> {feature}</li>)}
          </ul>
          <div className="mt-auto pt-6 border-t border-border flex items-center justify-between">
             <span className="font-bold">From ₦5,000/yr</span>
             <div className={cn("h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors", selected === 'store' ? "border-primary bg-primary" : "border-muted-foreground")}>{selected === 'store' && <div className="h-2 w-2 bg-white rounded-full" />}</div>
          </div>
        </div>

        <div onClick={() => setSelected('freelancer')} className={cn("relative cursor-pointer group rounded-[2rem] border-2 p-8 transition-all duration-300 flex flex-col", selected === 'freelancer' ? "border-primary bg-primary/5 shadow-2xl scale-[1.02]" : "border-border bg-card hover:border-primary/50 hover:shadow-xl")}>
          <div className="absolute -top-3 -right-3 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-lg rotate-6">Most Popular</div>
          <div className="h-16 w-16 rounded-2xl bg-teal-500/10 flex items-center justify-center mb-6"><Briefcase className="h-8 w-8 text-teal-500" /></div>
          <h2 className="text-2xl font-black mb-2">Offer Services</h2>
          <p className="text-sm text-muted-foreground mb-6 flex-1">Perfect for designers, developers, writers, and artisans. Build a portfolio and land clients globally.</p>
          <ul className="space-y-3 mb-8">
            {['Upload Unlimited Past Work', 'Post Gig Packages', 'Dedicated "Hire Me" Profile'].map(feature => <li key={feature} className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 text-teal-500" /> {feature}</li>)}
          </ul>
          <div className="mt-auto pt-6 border-t border-border flex items-center justify-between">
             <span className="font-bold">₦1,000/yr</span>
             <div className={cn("h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors", selected === 'freelancer' ? "border-primary bg-primary" : "border-muted-foreground")}>{selected === 'freelancer' && <div className="h-2 w-2 bg-white rounded-full" />}</div>
          </div>
        </div>
      </div>

      <div className="mt-10 max-w-md w-full">
        <button onClick={() => router.push(selected === 'store' ? '/seller/paywall?mode=store' : '/seller/paywall?mode=freelancer')} disabled={!selected} className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100">
          Continue as {selected === 'store' ? 'Store Owner' : selected === 'freelancer' ? 'Freelancer' : '...'} <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}