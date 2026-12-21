'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

type BadgeType =
  | 'verified'
  | 'top_rated'
  | 'trusted'
  | 'power_seller'
  | 'fast_responder'
  | 'new_seller'
  | 'rising_star';

interface Badge {
  type: BadgeType;
  label: string;
  emoji: string;
  description: string;
  color: string;
  bg: string;
  border: string;
}

function computeBadges(user: any, listingCount: number): Badge[] {
  if (!user) return [];
  const badges: Badge[] = [];

  const verified = user.verification_level === 'verified';
  const rating = Number(user.rating_avg) || 0;
  const count = Number(user.rating_count) || 0;
  const createdAt = user.created_at ? new Date(user.created_at).getTime() : Date.now();
  const isNew = Date.now() - createdAt < 30 * 24 * 60 * 60 * 1000;
  const lastActive = user.last_active_at ? new Date(user.last_active_at).getTime() : 0;
  const activeRecently = lastActive > 0 && Date.now() - lastActive < 24 * 60 * 60 * 1000;

  if (verified)
    badges.push({
      type: 'verified', label: 'Verified', emoji: '✅',
      description: 'Identity confirmed by PrimeMart.',
      color: 'text-green-500', bg: 'bg-green-500/10', border: 'border-green-500/20',
    });

  if (rating >= 4.7 && count >= 50)
    badges.push({
      type: 'trusted', label: 'Trusted', emoji: '💜',
      description: 'Rated 4.7+ from 50+ customers. One of our most reliable sellers.',
      color: 'text-purple-500', bg: 'bg-purple-500/10', border: 'border-purple-500/20',
    });

  if (rating >= 4.5 && count >= 10)
    badges.push({
      type: 'top_rated', label: 'Top Rated', emoji: '⭐',
      description: 'Consistently high ratings from 10+ customers.',
      color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20',
    });

  if (listingCount >= 10 && rating >= 4)
    badges.push({
      type: 'power_seller', label: 'Power Seller', emoji: '⚡',
      description: '10+ active listings and a 4.0+ average rating.',
      color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20',
    });

  if (activeRecently && !isNew)
    badges.push({
      type: 'fast_responder', label: 'Fast Responder', emoji: '🚀',
      description: 'Active in the last 24 hours — quick to reply.',
      color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20',
    });

  if (isNew && rating >= 4.5 && count >= 3 && count <= 9)
    badges.push({
      type: 'rising_star', label: 'Rising Star', emoji: '🌟',
      description: 'New seller with fast-growing great ratings.',
      color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/20',
    });

  if (isNew)
    badges.push({
      type: 'new_seller', label: 'New Seller', emoji: '🌸',
      description: 'Joined PrimeMart within the last 30 days.',
      color: 'text-pink-500', bg: 'bg-pink-500/10', border: 'border-pink-500/20',
    });

  return badges;
}

interface SellerBadgesProps {
  user?: any;
  seller?: any;
  listingCount?: number;
  size?: 'sm' | 'md' | 'lg';
  max?: number;
  className?: string;
}

export function SellerBadges({
  user,
  seller,
  listingCount,
  size = 'md',
  max,
  className,
}: SellerBadgesProps) {
  const sellerUser = user || seller;
  const [count, setCount] = useState<number>(listingCount ?? 0);
  const [activeBadge, setActiveBadge] = useState<Badge | null>(null);

  useEffect(() => {
    if (listingCount !== undefined) return;
    if (!sellerUser?.id) return;

    const supabase = createBrowserSupabase();
    supabase
      .from('listings')
      .select('*', { count: 'exact', head: true })
      .eq('seller_id', sellerUser.id)
      .eq('status', 'active')
      .then(({ count: c }: any) => setCount(c || 0));
  }, [sellerUser?.id, listingCount]);

  const allBadges = computeBadges(sellerUser, count);
  if (allBadges.length === 0) return null;

  const shownBadges = max ? allBadges.slice(0, max) : allBadges;
  const hiddenCount = max ? Math.max(0, allBadges.length - shownBadges.length) : 0;

  const sizeClasses = {
    sm: { pill: 'px-2 py-0.5 text-[9px] gap-0.5', emoji: 'text-[10px]' },
    md: { pill: 'px-2.5 py-1 text-[10px] gap-1', emoji: 'text-xs' },
    lg: { pill: 'px-3 py-1.5 text-xs gap-1.5', emoji: 'text-sm' },
  }[size];

  const haptic = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10);
  };

  return (
    <>
      <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
        {shownBadges.map((b) => (
          <button
            key={b.type}
            onClick={() => { haptic(); setActiveBadge(b); }}
            className={cn(
              'inline-flex items-center rounded-full font-black uppercase tracking-wider border transition-all active:scale-95',
              sizeClasses.pill,
              b.bg, b.color, b.border
            )}
          >
            <span className={sizeClasses.emoji}>{b.emoji}</span>
            <span>{b.label}</span>
          </button>
        ))}
        {hiddenCount > 0 && (
          <button
            onClick={() => { haptic(); setActiveBadge(allBadges[shownBadges.length]); }}
            className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider border border-border bg-secondary text-muted-foreground active:scale-95"
          >
            +{hiddenCount}
          </button>
        )}
      </div>

      {activeBadge && (
        <div
          className="fixed inset-0 z-[400] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in"
          onClick={() => setActiveBadge(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div className={cn(
                'flex h-14 w-14 items-center justify-center rounded-2xl text-3xl border',
                activeBadge.bg, activeBadge.border
              )}>
                {activeBadge.emoji}
              </div>
              <button
                onClick={() => setActiveBadge(null)}
                className="rounded-full p-2 hover:bg-secondary transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className={cn('text-xl font-black mb-1', activeBadge.color)}>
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

export default SellerBadges;