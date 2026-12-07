'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Nav, Footer } from '@/features/shared/nav';
import { MicroInteractions } from '@/components/micro-interactions';

export function GlobalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    const timer = window.setTimeout(() => setIsLoading(false), 520);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  
  // Hide nav for admin, listing pages, and store profile pages
  const isAdminRoute = pathname?.startsWith('/admin');
  const isListingRoute = pathname?.startsWith('/listing/');
  const isStoreRoute = pathname?.startsWith('/store/');
  const hasChrome = !(isAdminRoute || isListingRoute || isStoreRoute);

  return (
    <div className="site-shell">
      <div className="site-ambient" aria-hidden="true">
        <span className="site-orb site-orb-one" />
        <span className="site-orb site-orb-two" />
        <span className="site-orb site-orb-three" />
        <span className="site-grain" />
        <span className="site-cursor-glow" />
      </div>

      {isLoading && (
        <div className="page-loader" role="status" aria-live="polite">
          <div className="loader-center">
            <div className="loader-bag" aria-hidden="true">
              <span className="loader-bag-handle" />
              <span className="loader-bag-body">
                <Image src="/logo-black.png" alt="" width={68} height={68} priority className="loader-logo loader-logo-dark" />
                <Image src="/logo-white.png" alt="" width={68} height={68} priority className="loader-logo loader-logo-light" />
              </span>
              <span className="loader-bag-shine" />
            </div>
            <div className="loader-label">PrimeMart</div>
          </div>
        </div>
      )}

      <div className={hasChrome ? 'site-content flex min-h-screen flex-col' : 'site-content'}>
        {hasChrome ? (
          <>
            <Nav />
            <main className="site-main flex-1 pb-32 md:pb-0">{children}</main>
            <Footer />
          </>
        ) : children}
      </div>

      <MicroInteractions />
    </div>
  );
}
