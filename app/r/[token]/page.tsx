'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Loader2, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default function ResetProxyPage() {
  const params = useParams();
  const token = params.token as string;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid reset link.');
      return;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, '');

    if (!supabaseUrl) {
      setError('Server is not configured. Please contact admin.');
      return;
    }

    try {
      const decodedToken = decodeURIComponent(token);
      const verifyUrl = new URL(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/verify`);
      verifyUrl.searchParams.set('token', decodedToken);
      verifyUrl.searchParams.set('type', 'recovery');
      verifyUrl.searchParams.set('redirect_to', `${siteUrl}/reset-password`);

      // Give the spinner a moment to render, then redirect
      const timer = setTimeout(() => {
        window.location.replace(verifyUrl.toString());
      }, 150);

      return () => clearTimeout(timer);
    } catch (e: any) {
      setError(e?.message || 'Could not process reset link.');
    }
  }, [token]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 bg-background">
        <div className="max-w-md w-full rounded-3xl border border-border bg-card p-8 text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-foreground mb-2">Invalid Reset Link</h1>
          <p className="text-sm text-muted-foreground mb-6">{error}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
          >
            Back to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Verifying your reset link…</p>
      </div>
    </div>
  );
}