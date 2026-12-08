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
    <div className="sticky top-0 z-50 w-full px-4 pt-3 pb-2 bg-background/95 backdrop-blur-xl border-b border-border/50">
      <div className="max-w-xl mx-auto flex bg-secondary/50 border border-border shadow-sm rounded-xl p-1">
        {tabs.map((tab) => (
          <Link
            key={tab.path}
            href={tab.path}
            className={cn(
              "flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg transition-all",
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