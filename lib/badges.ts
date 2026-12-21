// lib/badges.ts
// PrimeMart seller badge computation — Wave 1
// Pure function, no side effects. Works client or server.

export type SellerBadgeType =
  | 'verified'
  | 'top_rated'
  | 'trusted'
  | 'power_seller'
  | 'fast_responder'
  | 'new_seller'
  | 'rising_star';

export interface SellerBadge {
  type: SellerBadgeType;
  label: string;
  emoji: string;
  description: string;
  color: string;   // tailwind text class
  bg: string;      // tailwind bg class
  border: string;  // tailwind border class
}

/**
 * Compute badges for a seller based on their user record + listing count.
 * `user` is the row from public.users (must include verification_level,
 * rating_avg, rating_count, created_at, last_active_at).
 * Returns badges in display order (most prestigious first).
 */
export function getSellerBadges(user: any, listingCount: number = 0): SellerBadge[] {
  if (!user) return [];

  const badges: SellerBadge[] = [];

  const verified = user.verification_level === 'verified';
  const rating = Number(user.rating_avg) || 0;
  const count = Number(user.rating_count) || 0;
  const createdAt = user.created_at ? new Date(user.created_at).getTime() : Date.now();
  const isNew = Date.now() - createdAt < 30 * 24 * 60 * 60 * 1000;
  const lastActive = user.last_active_at ? new Date(user.last_active_at).getTime() : 0;
  const activeRecently = lastActive > 0 && Date.now() - lastActive < 24 * 60 * 60 * 1000;

  if (verified) {
    badges.push({
      type: 'verified',
      label: 'Verified',
      emoji: '✅',
      description: 'Identity confirmed by PrimeMart.',
      color: 'text-green-500',
      bg: 'bg-green-500/10',
      border: 'border-green-500/20',
    });
  }

  if (rating >= 4.7 && count >= 50) {
    badges.push({
      type: 'trusted',
      label: 'Trusted',
      emoji: '💜',
      description: 'Rated 4.7+ from 50+ customers. One of our most reliable sellers.',
      color: 'text-purple-500',
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/20',
    });
  }

  if (rating >= 4.5 && count >= 10) {
    badges.push({
      type: 'top_rated',
      label: 'Top Rated',
      emoji: '⭐',
      description: 'Consistently high ratings from 10+ customers.',
      color: 'text-amber-500',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
    });
  }

  if (listingCount >= 10 && rating >= 4) {
    badges.push({
      type: 'power_seller',
      label: 'Power Seller',
      emoji: '⚡',
      description: '10+ active listings and a 4.0+ average rating.',
      color: 'text-emerald-500',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/20',
    });
  }

  if (activeRecently && !isNew) {
    badges.push({
      type: 'fast_responder',
      label: 'Fast Responder',
      emoji: '🚀',
      description: 'Active in the last 24 hours — quick to reply.',
      color: 'text-blue-500',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20',
    });
  }

  if (isNew && rating >= 4.5 && count >= 3 && count <= 9) {
    badges.push({
      type: 'rising_star',
      label: 'Rising Star',
      emoji: '🌟',
      description: 'New seller with fast-growing great ratings.',
      color: 'text-orange-500',
      bg: 'bg-orange-500/10',
      border: 'border-orange-500/20',
    });
  }

  if (isNew) {
    badges.push({
      type: 'new_seller',
      label: 'New Seller',
      emoji: '🌸',
      description: 'Joined PrimeMart within the last 30 days.',
      color: 'text-pink-500',
      bg: 'bg-pink-500/10',
      border: 'border-pink-500/20',
    });
  }

  return badges;
}