import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Verified Sellers in Nigeria · PrimeMart',
  description: 'Discover verified sellers on PrimeMart, explore their products, and choose between in-app deals and direct WhatsApp conversations.',
  keywords: ['verified sellers Nigeria', 'trusted online sellers', 'PrimeMart sellers'],
};

export default function VerifiedSellersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
