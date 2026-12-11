'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { Loader2, ArrowLeft, Check, Sparkles, ChevronRight, Crown } from 'lucide-react';
import { VendorApplicationForm } from '@/features/payments/VendorApplicationForm';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const STORE_PLANS = [
  {
    id: 'starter',
    name: 'Starter Plan (Promo)',
    price: 5000,
    originalPrice: 9000,
    listings: 20,
    popular: true,
    features: ['20 Active Listings', 'Verified Badge', 'WhatsApp Checkout', 'Store Theme Colors']
  },
  {
    id: 'growth',
    name: 'Growth Plan',
    price: 15000,
    originalPrice: null,
    listings: 50,
    popular: false,
    features: ['50 Active Listings', 'Verified Badge', 'WhatsApp Checkout', 'Store Theme Colors', 'Priority Support']
  },
  {
    id: 'pro',
    name: 'Pro Plan',
    price: 30000,
    originalPrice: null,
    listings: 100,
    popular: false,
    features: ['100 Active Listings', 'Verified Badge', 'WhatsApp Checkout', 'Store Theme Colors', 'Homepage Feature Banner']
  }
];

const FREELANCER_PLANS = [
  {
    id: 'freelancer',
    name: 'Freelancer Annual Pass',
    price: 1000,
    originalPrice: null,
    listings: 10,
    popular: true,
    features: ['10 Active Gigs', 'Unlimited Portfolio Items', 'Verified Freelancer Badge', 'Dedicated "Hire Me" Profile']
  }
];

export default function SellerPaywallPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isFreelancerMode = searchParams.get('mode') === 'freelancer';
  
  const [user, setUser] = useState<any>(null);
  const [existingPayment, setExistingPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);

  const plans = isFreelancerMode ? FREELANCER_PLANS : STORE_PLANS;

  useEffect(() => {
    async function loadData() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }

      const { data: payment } = await supabase
        .from('payments')
        .select('*')
        .eq('seller_id', user.id)
        .eq('status', 'pending_review')
        .maybeSingle();

      setUser(user);
      setExistingPayment(payment);
      setLoading(false);
    }
    loadData();
  }, [router]);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (existingPayment) {
    return (
      <div className="min-h-screen bg-background py-12">
        <VendorApplicationForm user={user} existingPayment={existingPayment} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <Link href="/become-seller" className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">{isFreelancerMode ? 'Freelancer Application' : 'Vendor Application'}</h1>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 mt-12">
        {!selectedPlan ? (
          <div className="flex flex-col items-center">
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 mb-4">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="text-xs font-bold text-primary uppercase tracking-widest">Launch Promo Active</span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-black text-foreground tracking-tight mb-4">
                Choose your <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-emerald-500">plan.</span>
              </h2>
              <p className="text-muted-foreground text-lg max-w-xl mx-auto">
                {isFreelancerMode 
                  ? "Get your own public portfolio, a dedicated Hire Me page, and start offering gigs today." 
                  : "Get your own verified storefront on PrimeMart. Select how many active products you want to showcase."}
              </p>
            </div>

            <div className={cn("grid gap-6 w-full max-w-5xl", isFreelancerMode ? "max-w-md" : "md:grid-cols-3")}>
              {plans.map((plan) => (
                <div 
                  key={plan.id}
                  className={cn(
                    "rounded-[2rem] border p-8 flex flex-col relative transition-all duration-300",
                    plan.popular 
                      ? "bg-card border-primary shadow-2xl shadow-primary/10 scale-105 z-10" 
                      : "bg-card border-border hover:border-primary/30"
                  )}
                >
                  {plan.popular && (
                    <div className="absolute top-0 inset-x-0 flex justify-center -mt-3">
                      <span className="bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider py-1 px-4 rounded-full shadow-md">
                        Best Value
                      </span>
                    </div>
                  )}

                  <div className="mb-6 text-center">
                    <h3 className="text-xl font-bold text-foreground mb-2 flex items-center justify-center gap-2">
                      {plan.id === 'pro' && <Crown className="h-5 w-5 text-amber-500" />}
                      {plan.name}
                    </h3>
                    <div className="flex items-center justify-center gap-2 mb-1">
                      {plan.originalPrice && (
                        <span className="text-muted-foreground line-through text-sm font-bold">Normally ₦{plan.originalPrice.toLocaleString()}</span>
                      )}
                      <span className="text-4xl font-black text-foreground tracking-tighter">₦{plan.price.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-widest">Per Year</p>
                  </div>

                  <div className="flex-1 space-y-4 mb-8">
                    {plan.features.map((feat, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <Check className="h-5 w-5 text-primary shrink-0" />
                        <span className="text-sm text-foreground font-medium">{feat}</span>
                      </div>
                    ))}
                  </div>

                  <button 
                    onClick={() => setSelectedPlan(plan)}
                    className={cn(
                      "w-full py-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2",
                      plan.popular
                        ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-[1.02] shadow-lg shadow-primary/20"
                        : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                    )}
                  >
                    Select Plan <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto">
            <button 
              onClick={() => setSelectedPlan(null)} 
              className="mb-6 text-sm font-bold text-primary flex items-center gap-1 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" /> Back to plans
            </button>
            <VendorApplicationForm 
              user={user} 
              existingPayment={existingPayment} 
              amount={selectedPlan.price} 
              planName={selectedPlan.name}
              mode={isFreelancerMode ? 'freelancer' : 'store'}
            />
          </div>
        )}
      </div>
    </div>
  );
}