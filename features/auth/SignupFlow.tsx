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
        "fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden bg-background/95 backdrop-blur-2xl transition-opacity duration-700",
        fadeOut ? "opacity-0 pointer-events-none" : "opacity-100"
      )}>
        {/* Compiler-safe CSS animation definitions. A plain style tag avoids the styled-jsx SWC crash. */}
        <style>{`
          .signup-success-scene {
            perspective: 1400px;
            transform-style: preserve-3d;
          }
          .signup-success-orbit {
            position: absolute;
            top: 50%;
            left: 50%;
            width: 15rem;
            height: 15rem;
            border: 1px solid hsl(var(--primary) / 0.2);
            border-radius: 9999px;
            transform: translate(-50%, -50%) rotateX(68deg) rotateZ(0deg);
            animation: signup-orbit 9s linear infinite;
          }
          .signup-success-orbit::after {
            content: '';
            position: absolute;
            top: -0.35rem;
            left: 50%;
            width: 0.7rem;
            height: 0.7rem;
            border-radius: 9999px;
            background: hsl(var(--primary));
            box-shadow: 0 0 1.5rem hsl(var(--primary) / 0.9);
            transform: translateX(-50%);
          }
          .signup-success-orbit-secondary {
            width: 12rem;
            height: 12rem;
            border-color: hsl(var(--primary) / 0.12);
            transform: translate(-50%, -50%) rotateX(68deg) rotateZ(90deg);
            animation-duration: 12s;
            animation-direction: reverse;
          }
          .signup-success-card {
            position: relative;
            width: 10rem;
            height: 10rem;
            transform-style: preserve-3d;
            animation: signup-float 4.5s ease-in-out infinite;
          }
          .signup-success-card::before,
          .signup-success-card::after {
            content: '';
            position: absolute;
            inset: 1rem;
            border-radius: 1.75rem;
            pointer-events: none;
          }
          .signup-success-card::before {
            background: linear-gradient(135deg, hsl(var(--primary) / 0.6), transparent 55%);
            transform: translateZ(-2rem) scale(1.08);
            filter: blur(0.35rem);
          }
          .signup-success-card::after {
            inset: 1.35rem;
            border: 1px solid hsl(var(--primary-foreground) / 0.3);
            transform: translateZ(2.5rem);
            opacity: 0.65;
          }
          .signup-success-layer-back {
            transform: translateZ(-2rem) rotateZ(-7deg) scale(0.92);
            filter: blur(0.15rem);
            opacity: 0.45;
          }
          .signup-success-layer-middle {
            transform: translateZ(0.5rem) rotateZ(4deg) scale(0.96);
            opacity: 0.7;
          }
          .signup-success-layer-front {
            transform: translateZ(3rem);
            box-shadow: 0 1.5rem 3rem -1rem hsl(var(--primary) / 0.55), inset 0 1px 0 hsl(var(--primary-foreground) / 0.35);
          }
          .signup-success-shine {
            position: absolute;
            inset: 0;
            overflow: hidden;
            border-radius: 1rem;
            pointer-events: none;
          }
          .signup-success-shine::after {
            content: '';
            position: absolute;
            top: -35%;
            left: -80%;
            width: 45%;
            height: 170%;
            background: linear-gradient(90deg, transparent, hsl(var(--primary-foreground) / 0.5), transparent);
            transform: rotate(25deg);
            animation: signup-shine 3.8s ease-in-out infinite;
          }
          .signup-success-ring {
            animation: signup-ring 2.4s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
          }
          .signup-success-content {
            animation: signup-slide-up 0.8s ease-out both;
          }
          .signup-success-delay-1 { animation-delay: 0.2s; opacity: 0; }
          .signup-success-delay-2 { animation-delay: 0.4s; opacity: 0; }
          .signup-success-delay-3 { animation-delay: 0.6s; opacity: 0; }
          .signup-success-progress {
            transform-origin: left center;
            animation: signup-load 2.5s linear forwards;
          }
          @keyframes signup-float {
            0%, 100% { transform: translateY(0) rotateX(7deg) rotateY(-9deg) rotateZ(-1deg); }
            50% { transform: translateY(-1rem) rotateX(-7deg) rotateY(9deg) rotateZ(1deg); }
          }
          @keyframes signup-orbit {
            from { transform: translate(-50%, -50%) rotateX(68deg) rotateZ(0deg); }
            to { transform: translate(-50%, -50%) rotateX(68deg) rotateZ(360deg); }
          }
          @keyframes signup-ring {
            0% { transform: translate(-50%, -50%) scale(0.72); opacity: 0.55; }
            70%, 100% { transform: translate(-50%, -50%) scale(1.55); opacity: 0; }
          }
          @keyframes signup-shine {
            0%, 28% { left: -80%; }
            65%, 100% { left: 150%; }
          }
          @keyframes signup-slide-up {
            from { opacity: 0; transform: translateY(1.25rem); }
            to { opacity: 1; transform: translateY(0); }
          }
          @keyframes signup-load {
            from { transform: scaleX(0); }
            to { transform: scaleX(1); }
          }
          @media (prefers-reduced-motion: reduce) {
            .signup-success-card,
            .signup-success-orbit,
            .signup-success-ring,
            .signup-success-shine::after,
            .signup-success-content,
            .signup-success-progress {
              animation: none;
            }
            .signup-success-delay-1,
            .signup-success-delay-2,
            .signup-success-delay-3 {
              opacity: 1;
            }
          }
        `}</style>

        <div className="signup-success-scene relative flex flex-col items-center">
          {/* Glowing Background Rings */}
          <div className="signup-success-ring absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20" />
          <div className="signup-success-ring absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10" style={{ animationDelay: '0.5s' }} />
          <div className="signup-success-orbit" aria-hidden="true" />
          <div className="signup-success-orbit signup-success-orbit-secondary" aria-hidden="true" />

          {/* 3D Floating Card */}
          <div className="signup-success-card relative mb-8 flex items-center justify-center">
            {/* Back Layer */}
            <div className="signup-success-layer-back absolute inset-0 rounded-[2rem] bg-primary/25" />
            {/* Middle Layer */}
            <div className="signup-success-layer-middle absolute inset-2 rounded-[1.5rem] bg-primary/45" />
            {/* Front Layer */}
            <div className="signup-success-layer-front absolute inset-4 flex items-center justify-center rounded-2xl border border-white/20 bg-primary text-primary-foreground">
              <Sparkles className="h-12 w-12 text-white drop-shadow-md" />
              <div className="signup-success-shine" />
            </div>
          </div>

          {/* Text Content */}
          <div className="z-10 space-y-3 text-center">
            <h2 className="signup-success-content signup-success-delay-1 text-3xl font-black tracking-tight text-foreground">
              Welcome to PrimeMart!
            </h2>
            <p className="signup-success-content signup-success-delay-2 font-medium text-muted-foreground">
              Hi {data.name.split(' ')[0]}, your account is ready.
            </p>
            
            {isSelling ? (
              <div className="signup-success-content signup-success-delay-3 mt-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm font-bold text-primary">
                {isFreelancer ? <Briefcase className="h-4 w-4" /> : <Store className="h-4 w-4" />}
                {isFreelancer ? 'Setting up your Portfolio...' : 'Setting up your Store...'}
              </div>
            ) : (
              <div className="signup-success-content signup-success-delay-3 mt-2 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-sm font-bold text-blue-500">
                <Sparkles className="h-4 w-4" /> Exploring the Marketplace...
              </div>
            )}
          </div>
          
          {/* Loading Indicator */}
          <div className="signup-success-content signup-success-delay-3 mt-12 flex flex-col items-center gap-2">
            <div className="h-1.5 w-32 overflow-hidden rounded-full bg-secondary">
              <div className="signup-success-progress h-full w-full rounded-full bg-primary" />
            </div>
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
