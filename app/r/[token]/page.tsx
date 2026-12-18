'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, AlertCircle } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export default function ResetProxyPage() {
  const params = useParams();
  const tokenParam = params.token as string | string[] | undefined;
  const rawToken = Array.isArray(tokenParam) ? tokenParam[0] : tokenParam;

  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    if (!rawToken) {
      setError('Invalid reset link.');
      return;
    }

    (async () => {
      try {
        const supabase = createBrowserSupabase();
        const tokenHash = decodeURIComponent(rawToken);

        const { error: verifyErr } = await supabase.auth.verifyOtp({
          type: 'recovery',
          token_hash: tokenHash,
        });

        if (verifyErr) {
          const msg = /expired|invalid/i.test(verifyErr.message)
            ? 'This reset link has expired or already been used. Please ask the admin for a new link.'
            : verifyErr.message;
          setError(msg);
          return;
        }

        // Session is now active — go straight to the PrimeMart reset form
        window.location.replace('/reset-password');
      } catch (e: any) {
        setError(e?.message || 'Could not verify the reset link.');
      }
    })();
  }, [rawToken]);

  if (error) {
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
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition"
          >
            Back to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[90vh] items-center justify-center px-4 py-12 bg-background relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-primary/20 blur-[100px]" />
      <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-blue-500/20 blur-[100px]" />

      <div className="glass-card relative w-full max-w-md rounded-3xl p-8 text-center border border-border shadow-xl z-10">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
        <h1 className="text-xl font-black text-foreground mb-2">Verifying your reset link…</h1>
        <p className="text-sm text-muted-foreground">
          Please wait while we securely confirm your PrimeMart account.
        </p>
      </div>
    </div>
  );
}