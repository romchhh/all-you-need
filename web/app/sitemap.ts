import type { MetadataRoute } from 'next';
import { ensureBusinessModerationColumns, prisma } from '@/lib/prisma';
import { publishedBusinessWhere } from '@/lib/business-visibility';
import { WEB_CATEGORIES } from '@/lib/categories';
import { absoluteUrl, getSiteUrl } from '@/lib/seo';
import { businessHref, listingHref } from '@/lib/urls';

export const revalidate = 3600;

function pushBoth(
  entries: MetadataRoute.Sitemap,
  path: string,
  meta: Omit<MetadataRoute.Sitemap[number], 'url'>,
) {
  entries.push({ url: absoluteUrl(path), ...meta });
  entries.push({
    url: absoluteUrl(path === '/' ? '/uk' : `/uk${path}`),
    ...meta,
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  pushBoth(entries, '/', {
    lastModified: now,
    changeFrequency: 'hourly',
    priority: 1,
  });
  pushBoth(entries, '/categories', {
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.9,
  });
  pushBoth(entries, '/businesses', {
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.8,
  });
  pushBoth(entries, '/search', {
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.7,
  });
  entries.push({
    url: absoluteUrl('/llms.txt'),
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.3,
  });
  for (const path of [
    '/about',
    '/contacts',
    '/help',
    '/rules',
    '/terms',
    '/privacy',
    '/impressum',
  ] as const) {
    pushBoth(entries, path, {
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.4,
    });
  }

  for (const cat of WEB_CATEGORIES) {
    pushBoth(entries, `/c/${cat.slug}`, {
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.85,
    });
  }

  try {
    await ensureBusinessModerationColumns();
    const [listings, businesses] = await Promise.all([
      prisma.listing.findMany({
        where: {
          AND: [
            { status: { in: ['active', 'approved'] } },
            { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
          ],
        },
        select: { id: true, title: true, updatedAt: true, publishedAt: true },
        orderBy: { id: 'desc' },
        take: 5000,
      }),
      prisma.businessProfile.findMany({
        where: publishedBusinessWhere,
        select: { id: true, businessName: true, updatedAt: true },
        take: 2000,
      }),
    ]);

    for (const row of listings) {
      const path = listingHref(row.id, row.title);
      pushBoth(entries, path, {
        lastModified: row.updatedAt || row.publishedAt || now,
        changeFrequency: 'daily',
        priority: 0.7,
      });
    }

    for (const row of businesses) {
      const path = businessHref(row.id, row.businessName);
      pushBoth(entries, path, {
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
