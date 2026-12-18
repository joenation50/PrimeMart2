'use client';

import { useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, AlertCircle, KeyRound, ArrowRight, ArrowLeft } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export default function ResetProxyPage() {
  const params = useParams();
  const tokenParam = params.token as string | string[] | undefined;
  const rawToken = Array.isArray(tokenParam) ? tokenParam[0] : tokenParam;

  const [state, setState] = useState<'ready' | 'verifying' | 'error'>('ready');
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  async function handleVerify() {
    if (busyRef.current) return;
    busyRef.current = true;
    setState('verifying');
    setError(null);

    if (!rawToken) {
      busyRef.current = false;
      setState('error');
      setError('Invalid reset link.');
      return;
    }

    try {
      const supabase = createBrowserSupabase();
      const tokenHash = decodeURIComponent(rawToken);

      const { error: verifyErr } = await supabase.auth.verifyOtp({
        type: 'recovery',
        token_hash: tokenHash,
      });

      if (verifyErr) {
        busyRef.current = false;
        setState('error');
        const msg = /expired|invalid/i.test(verifyErr.message)
          ? 'This reset link has expired or already been used. Please ask the admin for a new link.'
          : verifyErr.message;
        setError(msg);
        return;
      }

      window.location.replace('/reset-password');
    } catch (e: any) {
      busyRef.current = false;
      setState('error');
      setError(e?.message || 'Could not verify the reset link.');
    }
  }

  /* ---------- verifying ---------- */
  if (state === 'verifying') {
    return (
      <div className="flex min-h-[90vh] items-center justify-center px-4 py-12 bg-background relative overflow-hidden">
        <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-primary/20 blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-blue-500/20 blur-[100px]" />

        <div className="glass-card relative w-full max-w-md rounded-3xl p-8 text-center border border-border shadow-xl z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
          <h1 className="text-xl font-black text-foreground mb-2">Verifying your reset link…</h1>
          <p className="text-sm text-muted-foreground">Please wait a moment.</p>
        </div>
      </div>
    );
  }

  /* ---------- error ---------- */
  if (state === 'error') {
    return (
      <div className="flex min-h-[90vh] items-center justify-center px-4 py-12 bg-background relative overflow-hidden">
        <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-primary/20 blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-blue-500/20 blur-[100px]" />

        <div className="glass-card relative w-full max-w-md rounded-3xl p-8 text-center border border-border shadow-xl z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10">
            <AlertCircle className="h-8 w-8 text-red-500" />
          </div>
          <h1 className="text-2xl font-black text-foreground mb-2">Link expired or invalid</h1>
          <p className="text-sm text-muted-foreground mb-6 leading-relaxed">{error}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Login
          </Link>
        </div>
      </div>
    );
  }

  /* ---------- ready (requires tap) ---------- */
  return (
    <div className="flex min-h-[90vh] items-center justify-center px-4 py-12 bg-background relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-primary/20 blur-[100px]" />
      <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-blue-500/20 blur-[100px]" />

      <div className="glass-card relative w-full max-w-md rounded-3xl p-8 text-center border border-border shadow-xl z-10">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <KeyRound className="h-8 w-8 text-primary" />
        </div>
        <h1 className="text-2xl font-black text-foreground mb-2">Reset your PrimeMart password</h1>
        <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
          Tap the button below to continue. This link can only be used once.
        </p>

        <button
          onClick={handleVerify}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition"
        >
          Continue to Reset Password <ArrowRight className="h-4 w-4" />
        </button>

        <div className="text-center pt-4">
          <Link href="/login" className="text-xs font-bold text-muted-foreground hover:text-foreground">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}