import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = env.siteUrl || 'https://primemartapp.name.ng';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/buyer/',
        '/messages/',
        '/seller/account',
        '/seller/analytics',
        '/seller/listings',
        '/seller/notifications',
        '/seller/reviews',
        '/seller/settings',
        '/seller/paywall',
        '/login',
        '/signup',
        '/forgot-password',
        '/reset-password',
        '/report',
        '/banned',
        '/api/',
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
