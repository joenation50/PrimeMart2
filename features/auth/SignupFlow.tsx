'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Step1Country } from './Step1Country';
import { Step2Auth } from './Step2Auth';
import { Step3Profile } from './Step3Profile';
import { Step4Confirm } from './Step4Confirm';
import { signupAction } from '@/actions/auth';
import { Loader2, CheckCircle2, Store, Briefcase, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SignupData = {
  country: string;
  intent: 'browse' | 'sell' | null;
  account_mode: 'store' | 'freelancer'; 
  email: string;
  password: string;
  name: string;
  whatsapp: string;
  business_name: string;
  city: string;
};

export function SignupFlow() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successRedirect, setSuccessRedirect] = useState<string | null>(null);
  const [fadeOut, setFadeOut] = useState(false);
  
  const [data, setData] = useState<SignupData>({
    country: 'NG',
    intent: null,
    account_mode: 'store', 
    email: '',
    password: '',
    name: '',
    whatsapp: '',
    business_name: '',
    city: '',
  });

  // Trigger the fade out before redirecting
  useEffect(() => {
    if (successRedirect) {
      const timer1 = setTimeout(() => setFadeOut(true), 2500); // Start fading out after 2.5s
      const timer2 = setTimeout(() => { window.location.href = successRedirect; }, 3200); // Redirect after 3.2s
      return () => { clearTimeout(timer1); clearTimeout(timer2); };
    }
  }, [successRedirect]);

  function updateData(fields: Partial<SignupData>) {
    setData((prev) => ({ ...prev, ...fields }));
    if (error) setError(null);
  }

  function nextStep() { setError(null); setStep((s) => s + 1); }
  function prevStep() { setError(null); setStep((s) => s - 1); }

  function finalizeSignup() {
    setError(null);
    if (!data.password || data.password.length < 6) {
      setError("Your password must be at least 6 characters long.");
      setStep(2);
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append('email', data.email);
      formData.append('password', data.password);
      formData.append('name', data.name);
      formData.append('intent', data.intent || 'browse');
      formData.append('mode', data.account_mode); 
      formData.append('business_name', data.business_name);
      formData.append('whatsapp', data.whatsapp);
      formData.append('city', data.city);

      const result = await signupAction(formData);

      if (result?.error) {
        setError(result.error);
        const errMsg = result.error.toLowerCase();
        if (errMsg.includes('password') || errMsg.includes('email') || errMsg.includes('credential')) setStep(2); 
      } else if ('requiresEmailConfirmation' in result && result.requiresEmailConfirmation) {
        router.push(`/signup/check-email?email=${encodeURIComponent(result.email!)}`);
      } else if ('redirectTo' in result && result.redirectTo) {
        setSuccessRedirect(result.redirectTo);
      }
    });
  }

  // --- 3D SUCCESS ANIMATION SCREEN ---
  if (successRedirect) {
    const isFreelancer = data.account_mode === 'freelancer';
    const isSelling = data.intent === 'sell';

    return (
      <div className={cn(
        "fixed inset-0 z-[200] flex flex-col items-center justify-center bg-background/95 backdrop-blur-2xl transition-opacity duration-700",
        fadeOut ? "opacity-0 pointer-events-none" : "opacity-100"
      )}>
        {/* 3D CSS Animations */}
        <style jsx>{`
          .scene {
            perspective: 1200px;
          }
          .card-3d {
            transform-style: preserve-3d;
            animation: float 4s ease-in-out infinite;
          }
          .layer-1 { transform: translateZ(40px); }
          .layer-2 { transform: translateZ(20px); }
          .layer-3 { transform: translateZ(0px); }
          
          @keyframes float {
            0%, 100% { transform: translateY(0px) rotateX(5deg) rotateY(-5deg); }
            50% { transform: translateY(-15px) rotateX(-5deg) rotateY(5deg); }
          }
          @keyframes pulse-ring {
            0% { transform: scale(0.8); opacity: 0.5; }
            100% { transform: scale(1.5); opacity: 0; }
          }
          @keyframes slide-up {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .animate-ring {
            animation: pulse-ring 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
          }
          .animate-slide-up {
            animation: slide-up 0.8s ease-out forwards;
          }
          .delay-1 { animation-delay: 0.2s; opacity: 0; }
          .delay-2 { animation-delay: 0.4s; opacity: 0; }
          .delay-3 { animation-delay: 0.6s; opacity: 0; }
        `}</style>

        <div className="scene relative flex flex-col items-center">
          
          {/* Glowing Background Rings */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-primary/20 rounded-full animate-ring" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-primary/10 rounded-full animate-ring" style={{ animationDelay: '0.5s' }} />

          {/* 3D Floating Card */}
          <div className="card-3d relative w-40 h-40 flex items-center justify-center mb-8">
            {/* Back Layer */}
            <div className="absolute inset-0 bg-primary/20 rounded-[2rem] layer-1 blur-sm" />
            {/* Middle Layer */}
            <div className="absolute inset-2 bg-primary/40 rounded-[1.5rem] layer-2" />
            {/* Front Layer */}
            <div className="absolute inset-4 bg-primary text-primary-foreground rounded-2xl layer-3 shadow-2xl flex items-center justify-center border border-white/20">
              <Sparkles className="h-12 w-12 text-white drop-shadow-md" />
            </div>
          </div>

          {/* Text Content */}
          <div className="text-center space-y-3 z-10">
            <h2 className="text-3xl font-black text-foreground animate-slide-up delay-1 tracking-tight">
              Welcome to PrimeMart!
            </h2>
            <p className="text-muted-foreground font-medium animate-slide-up delay-2">
              Hi {data.name.split(' ')[0]}, your account is ready.
            </p>
            
            {isSelling ? (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary font-bold text-sm animate-slide-up delay-3 border border-primary/20 mt-2">
                {isFreelancer ? <Briefcase className="h-4 w-4" /> : <Store className="h-4 w-4" />}
                {isFreelancer ? 'Setting up your Portfolio...' : 'Setting up your Store...'}
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 text-blue-500 font-bold text-sm animate-slide-up delay-3 border border-blue-500/20 mt-2">
                <Sparkles className="h-4 w-4" /> Exploring the Marketplace...
              </div>
            )}
          </div>
          
          {/* Loading Indicator */}
          <div className="mt-12 flex flex-col items-center gap-2 animate-slide-up delay-3">
            <div className="h-1.5 w-32 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-primary animate-[pulse_1s_ease-in-out_infinite] w-full origin-left" style={{ animation: 'load 2.5s linear forwards' }} />
            </div>
            <style jsx>{`
               @keyframes load { from { transform: scaleX(0); } to { transform: scaleX(1); } }
            `}</style>
          </div>

        </div>
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="flex h-[400px] w-full flex-col items-center justify-center space-y-4 animate-in fade-in">
        <div className="relative flex items-center justify-center">
          <div className="absolute h-16 w-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <Loader2 className="h-6 w-6 text-primary animate-pulse" />
        </div>
        <p className="text-sm font-bold text-foreground">Securing your account...</p>
        <p className="text-xs text-muted-foreground">This only takes a moment.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-8 relative overflow-hidden">
      {/* Decorative background for the form */}
      <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <div className="mb-8 flex gap-1 relative z-10">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= step ? 'bg-primary' : 'bg-muted'}`} />
        ))}
      </div>
      
      {error && <div className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-500 border border-red-500/20 font-medium animate-in shake">{error}</div>}
      
      <div className="relative z-10">
        {step === 1 && <div className="animate-in slide-in-from-right-4 fade-in"><Step1Country data={data} updateData={updateData} onNext={nextStep} /></div>}
        {step === 2 && <div className="animate-in slide-in-from-right-4 fade-in"><Step2Auth data={data} updateData={updateData} onNext={nextStep} onBack={prevStep} /></div>}
        {step === 3 && <div className="animate-in slide-in-from-right-4 fade-in"><Step3Profile data={data} updateData={updateData} onNext={nextStep} onBack={prevStep} /></div>}
        {step === 4 && <div className="animate-in slide-in-from-right-4 fade-in"><Step4Confirm data={data} onBack={prevStep} onSubmit={finalizeSignup} /></div>}
      </div>
    </div>
  );
}