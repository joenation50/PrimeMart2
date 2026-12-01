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
      .select('title, price, images, users(name)')
      .eq('id', params.id)
      .maybeSingle();

    if (!listing) return { title: 'Listing Not Found | PrimeMart' };

    const title = listing.title;
    const priceText = `₦${listing.price.toLocaleString()}`;
    const image = listing.images?.[0] || '';
    
    // FIX: Handles if Supabase returns the user as an array or an object
    const userData = Array.isArray(listing.users) ? listing.users[0] : listing.users;
    const seller = userData?.name || 'PrimeMart';
    
    const link = `primemartapp.name.ng/listing/${params.id}`;
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://primemartapp.name.ng';
    
    const ogImageUrl = `${baseUrl}/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(priceText)}&image=${encodeURIComponent(image)}&link=${encodeURIComponent(link)}`;

    return {
      metadataBase: new URL(baseUrl),
      title: `${title} | PrimeMart`,
      description: `Buy ${title} for ${priceText} from ${seller} on PrimeMart.`,
      openGraph: {
        title: title,
        description: `Buy ${title} for ${priceText} on PrimeMart.`,
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: 'summary_large_image',
        title: title,
        description: `Buy ${title} for ${priceText} on PrimeMart.`,
        images: [ogImageUrl],
      },
    };
  } catch (error) {
    return { title: 'PrimeMart Listing' };
  }
}

export default function ListingPage() {
  return <ListingClient />;
}