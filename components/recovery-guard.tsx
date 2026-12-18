'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export function RecoveryGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const handledRef = useRef(false);

  useEffect(() => {
    if (pathname === '/reset-password') return;
    if (pathname?.startsWith('/r/')) return;
    if (handledRef.current) return;

    const supabase = createBrowserSupabase();

    const hash = typeof window !== 'undefined' ? window.location.hash || '' : '';
    const hasRecoveryHash = hash.includes('type=recovery');
    const urlParams = typeof window !== 'undefined' ? new URL(window.location.href).searchParams : null;
    const code = urlParams?.get('code') || null;

    if (hasRecoveryHash || code) {
      handledRef.current = true;
      const target = code ? `/reset-password?code=${code}` : '/reset-password';
      router.replace(target);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (handledRef.current) return;
      if (event === 'PASSWORD_RECOVERY') {
        handledRef.current = true;
        router.replace('/reset-password');
      }
    });

    return () => subscription.unsubscribe();
  }, [pathname, router]);

  return null;
}