'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Package, Briefcase, Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

export function MarketplaceTabs() {
  const pathname = usePathname();

  const tabs = [
    { label: 'SHOP', path: '/marketplace', icon: Package },
    { label: 'GIGS', path: '/gigs', icon: Briefcase },
    { label: 'BUZZ', path: '/buzz', icon: Flame },
  ];

  return (
    <div className="w-full px-0 pb-1 pt-4 sm:pt-5">
      <div className="mx-auto flex w-full max-w-xl rounded-2xl border border-border/70 bg-secondary/45 p-1.5 shadow-sm backdrop-blur-xl">
        {tabs.map((tab) => (
          <Link
            key={tab.path}
            href={tab.path}
            className={cn(
              "flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition-all",
              pathname === tab.path ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-4 w-4" />
            <span className="text-[9px] font-black uppercase tracking-widest">{tab.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
