import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Search Marketplace · PrimeMart',
  description: 'Search PrimeMart for products and verified sellers across Nigeria.',
  robots: { index: false, follow: true },
};

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
