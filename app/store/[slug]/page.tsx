import { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';
import StoreClient from './StoreClient';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const slug = params.slug;
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
    let query = supabase.from('users').select('store_slug, seller_code, name, seller_profiles(business_name, bio, logo_url, theme_color)');

    if (isUUID) query = query.or(`id.eq.${slug},store_slug.eq.${slug},seller_code.eq.${slug}`);
    else query = query.or(`store_slug.eq.${slug},seller_code.eq.${slug}`);

    const { data: store } = await query.maybeSingle();
    if (!store) return { title: 'Store Not Found | PrimeMart' };

    const profile = Array.isArray(store.seller_profiles) ? store.seller_profiles[0] : store.seller_profiles;
    const storeName = profile?.business_name || store.name || 'PrimeMart Store';
    const bio = profile?.bio || 'Shop verified items on PrimeMart.';
    const logo = profile?.logo_url || '';
    const themeColor = profile?.theme_color || '#22c55e'; 
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://primemartapp.name.ng';
    const pageUrl = `${baseUrl}/store/${store.store_slug || store.seller_code}`;
    const description = `${bio} Discover products, make an in-app deal, or connect directly with this seller on WhatsApp.`;
    const ogImageUrl = `${baseUrl}/api/og?title=${encodeURIComponent(storeName)}&subtitle=${encodeURIComponent(bio)}&image=${encodeURIComponent(logo)}&link=${encodeURIComponent(pageUrl)}&color=${encodeURIComponent(themeColor)}`;

    return {
      metadataBase: new URL(baseUrl),
      title: `${storeName} | PrimeMart`,
      description,
      alternates: { canonical: pageUrl },
      openGraph: { title: storeName, description, url: pageUrl, type: 'website', images: [{ url: ogImageUrl, width: 1200, height: 630, alt: storeName }] },
      twitter: { card: 'summary_large_image', title: storeName, description, images: [ogImageUrl] },
    };
  } catch (error) { return { title: 'PrimeMart Store' }; }
}

export default function StorePage() { return <StoreClient />; }
