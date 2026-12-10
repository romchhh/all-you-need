import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { WEB_CATEGORIES } from '@/lib/categories';
import { absoluteUrl, getSiteUrl } from '@/lib/seo';
import { businessHref, listingHref } from '@/lib/urls';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 1,
    },
    {
      url: absoluteUrl('/categories'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/businesses'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: absoluteUrl('/search'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/llms.txt'),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.3,
    },
    ...(['/about', '/contacts', '/help', '/rules', '/terms', '/privacy', '/impressum'] as const).map(
      (path) => ({
        url: absoluteUrl(path),
        lastModified: now,
        changeFrequency: 'monthly' as const,
        priority: 0.4,
      }),
    ),
  ];

  for (const cat of WEB_CATEGORIES) {
    entries.push({
      url: absoluteUrl(`/c/${cat.slug}`),
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.85,
    });
  }

  try {
    const [listings, businesses] = await Promise.all([
      prisma.listing.findMany({
        where: { status: { in: ['active', 'approved'] } },
        select: { id: true, title: true, updatedAt: true, publishedAt: true },
        orderBy: { id: 'desc' },
        take: 5000,
      }),
      prisma.businessProfile.findMany({
        where: {
          OR: [{ isPublished: true }, { subscriptionStatus: 'active' }],
        },
        select: { id: true, businessName: true, updatedAt: true },
        take: 2000,
      }),
    ]);

    for (const row of listings) {
      entries.push({
        url: absoluteUrl(listingHref(row.id, row.title)),
        lastModified: row.updatedAt || row.publishedAt || now,
        changeFrequency: 'daily',
        priority: 0.7,
      });
    }

    for (const row of businesses) {
      entries.push({
        url: absoluteUrl(businessHref(row.id, row.businessName)),
        lastModified: row.updatedAt || now,
        changeFrequency: 'weekly',
        priority: 0.65,
      });
    }
  } catch (error) {
    console.error('[sitemap]', error);
  }

  // Ensure absolute URLs even if helper misconfigured
  const site = getSiteUrl();
  return entries.map((e) => ({
    ...e,
    url: e.url.startsWith('http') ? e.url : `${site}${e.url}`,
  }));
}
