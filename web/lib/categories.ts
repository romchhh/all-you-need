/** Mirrors Mini App category ids used in Listing.category */
export const JOB_SUBCATEGORIES = [
  'vacancies',
  'part_time',
  'looking_for_work',
  'other_work',
] as const;

export const WEB_CATEGORIES: Array<{
  id: string;
  slug: string;
  localeKey:
    | 'services'
    | 'jobs'
    | 'fashion'
    | 'furniture'
    | 'electronics'
    | 'appliances'
    | 'kids'
    | 'home'
    | 'beauty'
    | 'auto'
    | 'hobby'
    | 'pets'
    | 'realty'
    | 'food';
  dbIds: string[];
  /** Extra Prisma where fragment for split nav items (services vs jobs). */
  extraWhere?: Record<string, unknown>;
}> = [
  {
    id: 'services',
    slug: 'services',
    localeKey: 'services',
    dbIds: ['services_work'],
    extraWhere: {
      OR: [
        { subcategory: null },
        { subcategory: { notIn: [...JOB_SUBCATEGORIES] } },
      ],
    },
  },
  {
    id: 'jobs',
    slug: 'jobs',
    localeKey: 'jobs',
    dbIds: ['services_work'],
    extraWhere: { subcategory: { in: [...JOB_SUBCATEGORIES] } },
  },
  { id: 'fashion', slug: 'fashion', localeKey: 'fashion', dbIds: ['fashion'] },
  { id: 'furniture', slug: 'furniture', localeKey: 'furniture', dbIds: ['furniture'] },
  { id: 'electronics', slug: 'electronics', localeKey: 'electronics', dbIds: ['electronics'] },
  { id: 'appliances', slug: 'appliances', localeKey: 'appliances', dbIds: ['appliances'] },
  { id: 'kids', slug: 'kids', localeKey: 'kids', dbIds: ['kids'] },
  { id: 'home', slug: 'home', localeKey: 'home', dbIds: ['home'] },
  { id: 'beauty', slug: 'beauty', localeKey: 'beauty', dbIds: ['beauty_wellness'] },
  { id: 'auto', slug: 'auto', localeKey: 'auto', dbIds: ['auto'] },
  { id: 'hobby', slug: 'hobby', localeKey: 'hobby', dbIds: ['hobby_sports', 'hobby'] },
  { id: 'pets', slug: 'pets', localeKey: 'pets', dbIds: ['pets'] },
  { id: 'realty', slug: 'realty', localeKey: 'realty', dbIds: ['realestate', 'realty'] },
  { id: 'food', slug: 'food', localeKey: 'food', dbIds: ['food_gastro'] },
];

export function resolveCategory(slug: string) {
  return WEB_CATEGORIES.find((c) => c.slug === slug || c.id === slug);
}

export function resolveCategoryDbIds(slug: string): string[] {
  return resolveCategory(slug)?.dbIds || [slug];
}

export function resolveLocaleKey(slug: string) {
  return resolveCategory(slug)?.localeKey;
}

export function categoryListingWhere(slug: string): Record<string, unknown> {
  const found = resolveCategory(slug);
  if (!found) return { category: slug };
  return {
    category: { in: found.dbIds },
    ...(found.extraWhere || {}),
  };
}

export type CategoryShowcase = {
  id: (typeof WEB_CATEGORIES)[number]['id'];
  slug: string;
  localeKey: (typeof WEB_CATEGORIES)[number]['localeKey'];
  count: number;
  /** Up to 3 cover photos from live listings. */
  images: string[];
};

/** Live listing counts per web nav category (from shared DB). */
export async function listCategoryCounts(): Promise<
  Array<{
    id: (typeof WEB_CATEGORIES)[number]['id'];
    slug: string;
    localeKey: (typeof WEB_CATEGORIES)[number]['localeKey'];
    count: number;
  }>
> {
  const showcases = await listCategoryShowcases();
  return showcases.map(({ id, slug, localeKey, count }) => ({ id, slug, localeKey, count }));
}

/** Counts + cover photos for the categories mosaic. */
export async function listCategoryShowcases(city?: string | null): Promise<CategoryShowcase[]> {
  const { prisma } = await import('@/lib/prisma');
  const { firstPhotoUrl } = await import('@/lib/media');
  const { publicListingWhere } = await import('@/lib/catalog-filters');
  try {
    return await Promise.all(
      WEB_CATEGORIES.map(async (cat) => {
        const where = {
          AND: [publicListingWhere(city), categoryListingWhere(cat.slug)],
        };
        const [count, rows] = await Promise.all([
          prisma.listing.count({ where }),
          prisma.listing.findMany({
            where,
            orderBy: [{ views: 'desc' }, { id: 'desc' }],
            take: 12,
            select: { images: true, optimizedImages: true },
          }),
        ]);
        const images: string[] = [];
        for (const row of rows) {
          const url = firstPhotoUrl(row.optimizedImages, row.images);
          if (!url || images.includes(url)) continue;
          images.push(url);
          if (images.length >= 3) break;
        }
        return {
          id: cat.id,
          slug: cat.slug,
          localeKey: cat.localeKey,
          count,
          images,
        };
      }),
    );
  } catch (error) {
    console.error('[listCategoryShowcases]', error);
    return WEB_CATEGORIES.map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      localeKey: cat.localeKey,
      count: 0,
      images: [],
    }));
  }
}
