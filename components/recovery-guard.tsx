'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export function RecoveryGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    if (pathname === '/reset-password') return; // already there

    const supabase = createBrowserSupabase();

    // 1. Immediate URL check — recovery hash OR PKCE code
    const hash = window.location.hash || '';
    const hasRecoveryHash = hash.includes('type=recovery');
    const urlParams = new URL(window.location.href).searchParams;
    const code = urlParams.get('code');

    if (hasRecoveryHash || code) {
      handledRef.current = true;
      const target = code ? `/reset-password?code=${code}` : '/reset-password';
      router.replace(target);
      return;
    }

    // 2. Listen for PASSWORD_RECOVERY event fired by the SDK after parsing the hash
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