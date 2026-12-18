'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { Lock, Loader2, CheckCircle2, AlertCircle, ArrowRight, ArrowLeft } from 'lucide-react';

type Stage = 'checking' | 'form' | 'no-session' | 'success';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    async function init() {
      try {
        // 1. Handle PKCE ?code= if present
        const url = new URL(window.location.href);
        const code = url.searchParams.get('code');
        if (code) {
          await supabase.auth.exchangeCodeForSession(code).catch(() => null);
        }

        // 2. Check for an existing recovery/session
        const { data: { session } } = await supabase.auth.getSession();
        if (session && !cancelled) {
          setStage('form');
          return;
        }

        // 3. Listen for PASSWORD_RECOVERY event fired by SDK when it parses the hash
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, sess) => {
          if (cancelled) return;
          if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && sess)) {
            setStage('form');
          }
        });
        unsubscribe = () => subscription.unsubscribe();

        // 4. If still checking after 3s, the link was invalid
        timeoutId = setTimeout(() => {
          if (!cancelled) {
            setStage((s) => (s === 'checking' ? 'no-session' : s));
          }
        }, 3000);
      } catch {
        if (!cancelled) setStage('no-session');
      }
    }

    init();

    return () => {
      cancelled = true;
      unsubscribe?.();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const supabase = createBrowserSupabase();

    const { error: updErr } = await supabase.auth.updateUser({ password });

    if (updErr) {
      const msg = /expired|invalid|session/i.test(updErr.message)
        ? 'This reset link has expired or already been used. Ask admin for a new one.'
        : updErr.message;
      setError(msg);
      setLoading(false);
      return;
    }

    setLoading(false);
    setStage('success');
    setTimeout(() => {
      window.location.href = '/marketplace';
    }, 2000);
  }

  // --- CHECKING ---
  if (stage === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Verifying your reset link…</p>
        </div>
      </div>
    );
  }

  // --- NO VALID SESSION ---
  if (stage === 'no-session') {
    return (
      <div className="flex min-h-[90vh] items-center justify-center px-4 bg-background">
        <div className="glass-card w-full max-w-md rounded-3xl p-8 text-center border border-border">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10">
            <AlertCircle className="h-8 w-8 text-red-500" />
          </div>
          <h1 className="text-2xl font-black text-foreground mb-2">Link expired or invalid</h1>
          <p className="text-sm text-muted-foreground mb-6">
            This password reset link has expired, already been used, or is malformed.
            Please ask the admin for a new link.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Login
          </Link>
        </div>
      </div>
    );
  }

  // --- SUCCESS ---
  if (stage === 'success') {
    return (
      <div className="flex min-h-[90vh] items-center justify-center px-4 bg-background">
        <div className="glass-card w-full max-w-md rounded-3xl p-8 text-center border border-border">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/10">
            <CheckCircle2 className="h-8 w-8 text-green-500" />
          </div>
          <h1 className="text-2xl font-black text-foreground">Password Updated!</h1>
          <p className="text-sm text-muted-foreground mt-2">Redirecting you to PrimeMart…</p>
          <Loader2 className="h-5 w-5 animate-spin text-primary mx-auto mt-4" />
        </div>
      </div>
    );
  }

  // --- FORM ---
  return (
    <div className="flex min-h-[90vh] items-center justify-center px-4 py-12 relative overflow-hidden bg-background">
      <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-primary/20 blur-[100px]" />
      <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-blue-500/20 blur-[100px]" />

      <div className="glass-card relative w-full max-w-md rounded-3xl p-8 border border-border shadow-xl z-10">
        <div className="mb-6">
          <h1 className="text-2xl font-black text-foreground">Set new password</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Choose a strong password for your PrimeMart account.
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-500 border border-red-500/20">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-bold text-foreground">New Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-3.5 h-4 w-4 text-muted-foreground" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-border bg-background pl-10 pr-4 py-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary transition"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-foreground">Confirm Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-3.5 h-4 w-4 text-muted-foreground" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-border bg-background pl-10 pr-4 py-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !password || !confirmPassword}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 disabled:opacity-50 transition"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Update Password'} <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}