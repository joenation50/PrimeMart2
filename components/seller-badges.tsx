'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { getSellerBadges, type SellerBadge } from '@/lib/badges';
import { X } from 'lucide-react';

type Props = {
  user: any;
  listingCount?: number;
  size?: 'sm' | 'md' | 'lg';
  max?: number;
  showTooltip?: boolean;
  className?: string;
};

export function SellerBadges({
  user,
  listingCount = 0,
  size = 'sm',
  max,
  showTooltip = true,
  className,
}: Props) {
  const [activeBadge, setActiveBadge] = useState<SellerBadge | null>(null);

  const badges = getSellerBadges(user, listingCount);
  if (badges.length === 0) return null;

  const visible = max ? badges.slice(0, max) : badges;
  const extra = max && badges.length > max ? badges.length - max : 0;

  const sizeClasses = {
    sm: { pill: 'px-2 py-0.5 text-[10px] gap-1', icon: 'h-3 w-3' },
    md: { pill: 'px-2.5 py-1 text-[11px] gap-1.5', icon: 'h-3.5 w-3.5' },
    lg: { pill: 'px-3 py-1.5 text-xs gap-1.5', icon: 'h-4 w-4' },
  }[size];

  return (
    <>
      <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
        {visible.map((badge) => {
          const Icon = badge.icon;
          return (
            <button
              key={badge.id}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (showTooltip) setActiveBadge(badge);
              }}
              className={cn(
                'inline-flex items-center rounded-full border font-bold transition-transform active:scale-95',
                badge.bg,
                badge.border,
                badge.color,
                sizeClasses.pill
              )}
            >
              <Icon className={sizeClasses.icon} />
              {badge.label}
            </button>
          );
        })}
        {extra > 0 && (
          <span className={cn(
            'inline-flex items-center rounded-full border border-border bg-secondary font-bold text-muted-foreground',
            sizeClasses.pill
          )}>
            +{extra}
          </span>
        )}
      </div>

      {/* Tooltip modal */}
      {activeBadge && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in"
          onClick={() => setActiveBadge(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className={cn(
                'grid h-12 w-12 shrink-0 place-items-center rounded-2xl border',
                activeBadge.bg,
                activeBadge.border
              )}>
                <activeBadge.icon className={cn('h-6 w-6', activeBadge.color)} />
              </div>
              <button
                onClick={() => setActiveBadge(null)}
                className="rounded-full p-2 hover:bg-secondary"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <h3 className={cn('text-lg font-black mb-1', activeBadge.color)}>
              {activeBadge.label}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {activeBadge.description}
            </p>
          </div>
        </div>
      )}
    </>
  );
}