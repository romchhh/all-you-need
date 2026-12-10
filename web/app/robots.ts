import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/login',
          '/profile',
          '/sell',
          '/sell/',
          '/favorites',
          '/business/edit',
          '/business/new',
        ],
      },
      {
        userAgent: 'GPTBot',
        allow: [
          '/',
          '/llms.txt',
          '/c/',
          '/listing/',
          '/categories',
          '/businesses',
          '/search',
          '/about',
          '/contacts',
          '/help',
          '/rules',
          '/terms',
          '/privacy',
          '/impressum',
        ],
        disallow: ['/api/', '/login', '/profile', '/sell', '/favorites'],
      },
      {
        userAgent: 'Google-Extended',
        allow: ['/', '/llms.txt'],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
