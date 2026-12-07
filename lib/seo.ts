// lib/seo.ts
import type { Metadata } from 'next';
import { SITE_NAME, SITE_TAGLINE } from './constants';
import { env } from './env';

export function baseMetadata(): Metadata {
  const baseUrl = env.siteUrl || 'https://primemartapp.name.ng';
  const description = 'PrimeMart is a trusted Nigerian marketplace for discovering products, making in-app deals, and starting direct WhatsApp chats with verified sellers.';
  const ogImage = `${baseUrl}/api/og?title=PrimeMart&subtitle=Discover products. Make deals in-app or chat directly on WhatsApp.`;
  
  return {
    metadataBase: new URL(baseUrl),
    alternates: { canonical: baseUrl },
    title: {
      default: `${SITE_NAME} — ${SITE_TAGLINE}`,
      template: `%s · ${SITE_NAME}`,
    },
    description,
    keywords: ['Nigerian marketplace', 'buy and sell online Nigeria', 'in-app deals', 'WhatsApp marketplace', 'verified sellers Nigeria', 'online shopping Nigeria'],
    icons: {
      icon: '/favicon.ico',
      apple: '/apple-touch-icon.png',
    },
    openGraph: {
      siteName: SITE_NAME,
      type: 'website',
      title: `${SITE_NAME} — ${SITE_TAGLINE}`,
      description,
      url: baseUrl,
      images: [{ url: ogImage, width: 1200, height: 630, alt: 'PrimeMart marketplace' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${SITE_NAME} — ${SITE_TAGLINE}`,
      description,
      images: [ogImage],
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
    alternates: { canonical: `${baseUrl}/marketplace` },
    title: `${listing.title} · ${priceText}`,
    description: `Discover ${listing.title} for ${priceText} on ${SITE_NAME}. Make a deal in-app or chat directly with the seller on WhatsApp.`,
    openGraph: {
      title: listing.title,
      description: `Discover ${listing.title} for ${priceText} on ${SITE_NAME}. Make a deal in-app or chat directly with the seller on WhatsApp.`,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
    },
  };
}

export function sellerMetadata(seller: { business_name: string; bio?: string | null }): Metadata {
  const baseUrl = env.siteUrl || 'https://primemartapp.name.ng';
  const bio = seller.bio || `${seller.business_name} on ${SITE_NAME}`;
  
  const ogImageUrl = `${baseUrl}/api/og?title=${encodeURIComponent(seller.business_name)}&subtitle=${encodeURIComponent(bio)}`;

  return {
    alternates: { canonical: `${baseUrl}/verified-sellers` },
    title: seller.business_name,
    description: bio,
    openGraph: {
      title: seller.business_name,
      description: bio,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
    },
  };
}
