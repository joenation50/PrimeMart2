import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cookie Policy · PrimeMart',
  description: 'Learn how PrimeMart uses cookies and similar technologies to keep the marketplace useful, secure, and reliable.',
};

export default function CookiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
