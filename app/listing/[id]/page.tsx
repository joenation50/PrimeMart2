import { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';
import ListingClient from './ListingClient';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  try {
    const { data: listing } = await supabase
      .from('listings')
      .select('title, price, images, users(name, seller_profiles(theme_color, business_name))')
      .eq('id', params.id)
      .maybeSingle();

    if (!listing) return { title: 'Listing Not Found | PrimeMart' };

    const title = listing.title;
    const priceText = `₦${Number(listing.price || 0).toLocaleString()}`;
    const image = listing.images?.[0] || '';

    const userData = Array.isArray(listing.users) ? listing.users[0] : listing.users;
    const profileData = Array.isArray(userData?.seller_profiles)
      ? userData?.seller_profiles[0]
      : userData?.seller_profiles;

    const seller = profileData?.business_name || userData?.name || 'PrimeMart';
    const themeColor = profileData?.theme_color || '#22c55e';
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://primemartapp.name.ng';
    const pageUrl = `${baseUrl}/listing/${params.id}`;
    const ogImageUrl = `${baseUrl}/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(priceText)}&image=${encodeURIComponent(image)}&link=${encodeURIComponent(pageUrl)}&color=${encodeURIComponent(themeColor)}`;

    const description = `Discover ${title} for ${priceText} from ${seller} on PrimeMart. Chat directly, build a portfolio, or make a deal today.`;

    return {
      metadataBase: new URL(baseUrl),
      title: `${title} | PrimeMart`,
      description,
      alternates: { canonical: pageUrl },
      openGraph: {
        title,
        description,
        url: pageUrl,
        type: 'website',
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogImageUrl],
      },
    };
  } catch {
    return { title: 'PrimeMart Listing' };
  }
}

export default function ListingPage() {
  return <ListingClient />;
}