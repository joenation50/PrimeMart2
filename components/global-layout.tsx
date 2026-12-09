'use client';

import { usePathname } from 'next/navigation';
import { Nav, Footer } from '@/features/shared/nav';

export function GlobalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  
  // Hide nav for admin, listing pages, and store profile pages
  const isAdminRoute = pathname?.startsWith('/admin');
  const isListingRoute = pathname?.startsWith('/listing/');
  const isStoreRoute = pathname?.startsWith('/store/');
  const isChatRoute = pathname?.startsWith('/messages/');

  if (isAdminRoute || isListingRoute || isStoreRoute || isChatRoute) {
    return <>{children}</>;
  }

  return (
    <div className="app-viewport flex min-h-[100svh] min-w-0 flex-col">
      <Nav />
      <main className="site-main min-w-0 flex-1 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </main>
      <Footer />
    </div>
  );
}
