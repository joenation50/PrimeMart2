// lib/seo.ts
import type { Metadata } from 'next';
import { SITE_NAME, SITE_TAGLINE } from './constants';
import { env } from './env';

export function baseMetadata(): Metadata {
  const baseUrl = env.siteUrl || 'https://primemartapp.name.ng';
  
  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: `${SITE_NAME} — ${SITE_TAGLINE}`,
      template: `%s · ${SITE_NAME}`,
    },
    description: 'A premium marketplace for verified vendors in Nigeria. Shop, chat on WhatsApp, and buy with confidence.',
    icons: {
      icon: '/favicon.ico',
      apple: '/apple-touch-icon.png',
    },
    openGraph: {
      siteName: SITE_NAME,
      type: 'website',
      // Use the dynamic generator for the homepage default image
      images: [{ url: `${baseUrl}/api/og?title=PrimeMart&subtitle=Shop at its prime`, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      images: [`${baseUrl}/api/og?title=PrimeMart&subtitle=Shop at its prime`],
    },
  };
}

export function listingMetadata(listing: {
  title: string;
  price: number;
  currency: string;
  images: string[];
}): Metadata {
  const baseUrl = env.siteUrl || 'https://primemartapp.name.ng';
  const priceText = `₦${listing.price.toLocaleString()}`;
  const image = listing.images?.[0] || '';
  const link = `${baseUrl}/marketplace`; // Fallback link
  
  const ogImageUrl = `${baseUrl}/api/og?title=${encodeURIComponent(listing.title)}&subtitle=${encodeURIComponent(priceText)}&image=${encodeURIComponent(image)}&link=${encodeURIComponent(link)}`;

  return {
    title: `${listing.title} · ${priceText}`,
    description: `Buy ${listing.title} on ${SITE_NAME}.`,
    openGraph: {
      title: listing.title,
      description: `Buy ${listing.title} for ${priceText} on ${SITE_NAME}.`,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
    },
  };
}

export function sellerMetadata(seller: { business_name: string; bio?: string | null }): Metadata {
  const baseUrl = env.siteUrl || 'https://primemartapp.name.ng';
  const bio = seller.bio || `${seller.business_name} on ${SITE_NAME}`;
  
  const ogImageUrl = `${baseUrl}/api/og?title=${encodeURIComponent(seller.business_name)}&subtitle=${encodeURIComponent(bio)}`;

  return {
    title: seller.business_name,
    description: bio,
    openGraph: {
      title: seller.business_name,
      description: bio,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
    },
  };
}