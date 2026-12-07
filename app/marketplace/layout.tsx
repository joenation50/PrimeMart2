import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Marketplace — Shop from Verified Sellers in Nigeria',
  description: 'Browse products from verified Nigerian sellers, compare listings, make in-app deals, and chat directly on WhatsApp when you need to.',
  keywords: ['Nigeria marketplace', 'buy products online Nigeria', 'verified sellers', 'in-app shopping', 'WhatsApp sellers'],
};

export default function MarketplaceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
