// app/seller/[id]/page.tsx
import { StorefrontPage } from '@/features/storefront/StorefrontPage';
import { Metadata } from 'next';
import { createServerSupabase } from '@/lib/supabase';

export async function generateMetadata({ params }: { params: { id: string } }): Promise < Metadata > {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from('seller_profiles').select('business_name, bio').eq('user_id', params.id).single();
  if (!data) return { title: 'Seller not found' };
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://primemartapp.name.ng';
  const pageUrl = `${baseUrl}/seller/${params.id}`;
  const description = data.bio || `Explore ${data.business_name}'s products on PrimeMart, make a deal in-app, or connect directly on WhatsApp.`;
  const ogImage = `${baseUrl}/api/og?title=${encodeURIComponent(data.business_name)}&subtitle=${encodeURIComponent('Verified seller on PrimeMart')}`;
  return {
    title: `${data.business_name} · PrimeMart`,
    description,
    alternates: { canonical: pageUrl },
    openGraph: { title: data.business_name, description, url: pageUrl, type: 'profile', images: [{ url: ogImage, width: 1200, height: 630, alt: data.business_name }] },
    twitter: { card: 'summary_large_image', title: data.business_name, description, images: [ogImage] },
  };
}

export default function Page({ params }: { params: { id: string } }) {
  return <StorefrontPage id={params.id} />;
}
