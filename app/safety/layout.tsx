import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Marketplace Safety Guidelines · PrimeMart',
  description: 'Follow practical safety guidelines for PrimeMart in-app deals, meetups, payments, and direct WhatsApp chats.',
  keywords: ['online marketplace safety Nigeria', 'safe buying Nigeria', 'safe selling Nigeria'],
};

export default function SafetyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
