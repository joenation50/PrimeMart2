import type { LucideIcon } from 'lucide-react';
import {
  ShieldCheck, Award, Zap, TrendingUp, Sparkles, Star, Crown,
} from 'lucide-react';

export type SellerBadge = {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;      // text color class
  bg: string;         // background color class
  border: string;     // border color class
  description: string;
};

const isWithin = (dateString: string | null | undefined, ms: number): boolean => {
  if (!dateString) return false;
  return Date.now() - new Date(dateString).getTime() < ms;
};

const DAY = 24 * 60 * 60 * 1000;

export function getSellerBadges(user: any, listingCount = 0): SellerBadge[] {
  if (!user) return [];
  const badges: SellerBadge[] = [];

  const ratingAvg = Number(user.rating_avg) || 0;
  const ratingCount = Number(user.rating_count) || 0;
  const isVerified = user.verification_level === 'verified';
  const isActiveToday = isWithin(user.last_active_at, DAY);
  const isNew = isWithin(user.created_at, 30 * DAY);

  // 1. Verified
  if (isVerified) {
    badges.push({
      id: 'verified',
      label: 'Verified',
      icon: ShieldCheck,
      color: 'text-primary',
      bg: 'bg-primary/10',
      border: 'border-primary/20',
      description: 'This account has been reviewed and approved by the PrimeMart admin team.',
    });
  }

  // 2. Top Rated
  if (ratingAvg >= 4.5 && ratingCount >= 10) {
    badges.push({
      id: 'top-rated',
      label: 'Top Rated',
      icon: Award,
      color: 'text-amber-500',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      description: `Rated ${ratingAvg.toFixed(1)}★ by ${ratingCount} buyers — consistently excellent service.`,
    });
  }

  // 3. Trusted Seller
  if (ratingAvg >= 4.7 && ratingCount >= 50) {
    badges.push({
      id: 'trusted',
      label: 'Trusted',
      icon: Crown,
      color: 'text-purple-500',
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/20',
      description: `A highly-rated seller with ${ratingCount}+ positive reviews. Buy with confidence.`,
    });
  }

  // 4. Power Seller
  if (listingCount >= 10 && ratingAvg >= 4) {
    badges.push({
      id: 'power',
      label: 'Power Seller',
      icon: TrendingUp,
      color: 'text-emerald-500',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/20',
      description: `${listingCount} active listings — a serious seller with a full catalog.`,
    });
  }

  // 5. Fast Responder
  if (isActiveToday && !isNew) {
    badges.push({
      id: 'fast',
      label: 'Fast Responder',
      icon: Zap,
      color: 'text-blue-500',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20',
      description: 'Usually replies to messages within an hour.',
    });
  }

  // 6. New Seller
  if (isNew) {
    badges.push({
      id: 'new',
      label: 'New Seller',
      icon: Sparkles,
      color: 'text-pink-500',
      bg: 'bg-pink-500/10',
      border: 'border-pink-500/20',
      description: 'Recently joined PrimeMart — be one of their first customers.',
    });
  }

  // 7. Rising Star (new + good early traction)
  if (isNew && ratingAvg >= 4.5 && ratingCount >= 3 && ratingCount < 10) {
    badges.push({
      id: 'rising',
      label: 'Rising Star',
      icon: Star,
      color: 'text-orange-500',
      bg: 'bg-orange-500/10',
      border: 'border-orange-500/20',
      description: `Early success — ${ratingAvg.toFixed(1)}★ rating from ${ratingCount} reviews.`,
    });
  }

  return badges;
}