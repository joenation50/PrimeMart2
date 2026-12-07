import { MetadataRoute } from 'next';
import { createServerSupabase } from '@/lib/supabase';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = env.siteUrl || 'https://primemartapp.name.ng';
  const now = new Date();
  const publicRoutes = [
    '',
    '/marketplace',
    '/about',
    '/verified-sellers',
    '/contact',
    '/careers',
    '/safety',
    '/privacy',
    '/terms',
    '/cookies',
  ];

  try {
    const supabase = await createServerSupabase();
    
    // Get active listings
    const { data: listings } = await supabase
      .from('listings')
      .select('id, updated_at')
      .eq('status', 'active')
      .limit(1000);

    const listingUrls = (listings || []).map((listing) => ({
      url: `${baseUrl}/listing/${listing.id}`,
      lastModified: new Date(listing.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));

    return [
      ...publicRoutes.map((route) => ({
        url: `${baseUrl}${route}`,
        lastModified: now,
        changeFrequency: route === '' || route === '/marketplace' ? 'daily' as const : 'monthly' as const,
        priority: route === '' ? 1 : route === '/marketplace' ? 0.9 : 0.6,
      })),
      ...listingUrls,
    ];
  } catch (error) {
    return publicRoutes.map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: now,
      changeFrequency: route === '' || route === '/marketplace' ? 'daily' as const : 'monthly' as const,
      priority: route === '' ? 1 : route === '/marketplace' ? 0.9 : 0.6,
    }));
  }
}
