import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Careers at PrimeMart',
  description: 'Explore opportunities to help build a better way for Nigerians to discover products, make deals, and connect with sellers.',
};

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
