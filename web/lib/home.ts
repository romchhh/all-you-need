import { prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import { formatPriceLabel, formatRelativeTime } from '@/lib/listing-format';
import { firstPhotoUrl, toPublicUrl } from '@/lib/media';
import { listingHref } from '@/lib/urls';
import type { Lang } from '@/lib/i18n';
import { businessCityWhere, publicListingWhere } from '@/lib/catalog-filters';
import {
  isBusinessProfilePubliclyVisible,
  publishedBusinessWhere,
} from '@/lib/business-visibility';
import { businessSphereCategoryIds } from '@/lib/business-spheres';

export type WebBusinessCard = {
  id: number;
  name: string;
  description: string;
  city: string;
  rating: number;
  reviewsCount: number;
  initials: string;
  coverUrl: string | null;
  logoUrl: string | null;
};

export type WebListingCard = {
  id: number;
  href: string;
  title: string;
  priceLabel: string;
  city: string;
  imageUrl: string | null;
  timeAgo: string;
  status?: string;
  views?: number;
  favorited?: boolean;
  /** For auto-cover when imageUrl is null (Mini App parity). */
  category?: string | null;
  subcategory?: string | null;
  description?: string | null;
  profileType?: 'personal' | 'business' | string | null;
  promotionType?: string | null;
  promotionEnds?: string | null;
  autoRenew?: boolean;
  expiresAt?: string | null;
  rejectionReason?: string | null;
};

export type PopularTile = WebListingCard;

export type PopularBlock = {
  key: 'home' | 'fashion' | 'hobby';
  href: string;
  tiles: PopularTile[];
};

export type RealtySectionData = {
  href: string;
  heroImageUrl: string | null;
  cards: WebListingCard[];
};

const POPULAR_SOURCES: Array<{ key: PopularBlock['key']; href: string; categories: string[] }> = [
  { key: 'home', href: '/c/home', categories: ['home'] },
  { key: 'fashion', href: '/c/fashion', categories: ['fashion'] },
  { key: 'hobby', href: '/c/hobby', categories: ['hobby_sports', 'hobby'] },
];

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function shortText(value: string, max = 72): string {
  const oneLine = value.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= max) return oneLine;
  return `${oneLine.slice(0, max - 1).trim()}…`;
}

function mapListing(
  row: {
    id: number;
    title: string;
    description?: string | null;
    price: string;
    currency: string | null;
    isFree: boolean;
    location: string;
    images: string;
    optimizedImages: string | null;
    publishedAt: Date | null;
    createdAt: Date;
    category?: string | null;
    subcategory?: string | null;
    promotionType?: string | null;
    promotionEnds?: Date | null;
    views?: number;
    profileType?: string | null;
    user?: {
      businessProfile: { isPublished: boolean; subscriptionStatus: string | null } | null;
    } | null;
  },
  lang: Lang,
): WebListingCard {
  const cityRaw = (row.location || '').trim();
  return {
    id: row.id,
    href: listingHref(row.id, row.title || ''),
    title: shortText(row.title || '', 48),
    priceLabel: formatPriceLabel(row, lang),
    city: cityRaw ? cityLabel(cityRaw.split(',')[0].trim(), lang) : '—',
    imageUrl: firstPhotoUrl(row.optimizedImages, row.images),
    timeAgo: formatRelativeTime(row.publishedAt || row.createdAt, lang),
    category: row.category ?? null,
    subcategory: row.subcategory ?? null,
    description: row.description ?? null,
    promotionType: row.promotionType ?? null,
    promotionEnds: row.promotionEnds ? new Date(row.promotionEnds).toISOString() : null,
    views: row.views,
    profileType:
      row.profileType === 'business' &&
      isBusinessProfilePubliclyVisible(row.user?.businessProfile)
        ? 'business'
        : 'personal',
  };
}

const listingSelect = {
  id: true,
  title: true,
  description: true,
  price: true,
  currency: true,
  isFree: true,
  location: true,
  images: true,
  optimizedImages: true,
  publishedAt: true,
  createdAt: true,
  category: true,
  subcategory: true,
  promotionType: true,
  promotionEnds: true,
  views: true,
  profileType: true,
  user: {
    select: {
      businessProfile: {
        select: { isPublished: true, subscriptionStatus: true },
      },
    },
  },
} as const

const businessCardSelect = {
  id: true,
  businessName: true,
  description: true,
  city: true,
  coverImage: true,
  logo: true,
  user: { select: { rating: true, reviewsCount: true } },
} as const;

function mapBusinessCard(
  b: {
    id: number;
    businessName: string;
    description: string;
    city: string;
    coverImage: string | null;
    logo: string | null;
    user: { rating: number | null; reviewsCount: number | null } | null;
  },
  lang: Lang,
): WebBusinessCard {
  const name = (b.businessName || 'Business').trim();
  const city = (b.city || '').trim();
  return {
    id: b.id,
    name,
    description: shortText(b.description || ''),
    city: city ? cityLabel(city, lang) : '—',
    rating: Number(b.user?.reviewsCount || 0) > 0 ? Number(b.user?.rating ?? 0) : 0,
    reviewsCount: Number(b.user?.reviewsCount ?? 0),
    initials: initialsFromName(name),
    coverUrl: firstPhotoUrl(b.coverImage),
    logoUrl: b.logo ? toPublicUrl(b.logo) : null,
  };
}

export async function listFeaturedBusinesses(
  lang: Lang,
  limit = 12,
  city?: string | null,
): Promise<WebBusinessCard[]> {
  try {
    const cityWhere = businessCityWhere(city);
    const rows = await prisma.businessProfile.findMany({
      where: cityWhere ? { AND: [publishedBusinessWhere, cityWhere] } : publishedBusinessWhere,
      orderBy: [{ followersCount: 'desc' }, { id: 'desc' }],
      take: limit,
      select: businessCardSelect,
    });
    return rows.map((b) => mapBusinessCard(b, lang));
  } catch (error) {
    console.error('[listFeaturedBusinesses]', error);
    return [];
  }
}

export type BusinessCatalogFilters = {
  sphere?: string;
  direction?: string;
  serviceArea?: string;
  minRating?: number;
  sort?: 'followers' | 'rating' | 'newest';
};

function businessCatalogWhere(
  city?: string | null,
  search?: string | null,
  filters?: BusinessCatalogFilters,
) {
  const and: Record<string, unknown>[] = [publishedBusinessWhere];
  const cityWhere = businessCityWhere(city);
  if (cityWhere) and.push(cityWhere);
  const q = (search || '').trim();
  if (q) {
    and.push({
      OR: [
        { businessName: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
        { subcategory: { contains: q, mode: 'insensitive' } },
      ],
    });
  }
  if (filters?.sphere) {
    and.push({ category: { in: businessSphereCategoryIds(filters.sphere) } });
  }
  if (filters?.direction) {
    and.push({ subcategory: { contains: filters.direction, mode: 'insensitive' } });
  }
  if (filters?.serviceArea) and.push({ serviceArea: filters.serviceArea });
  if (filters?.minRating && filters.minRating > 0) {
    and.push({ user: { rating: { gte: filters.minRating }, reviewsCount: { gte: 1 } } });
  }
  return and.length === 1 ? and[0] : { AND: and };
}

function businessCatalogOrder(sort?: BusinessCatalogFilters['sort']) {
  if (sort === 'rating') return [{ user: { rating: 'desc' as const } }, { id: 'desc' as const }];
  if (sort === 'newest') return [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
  return [{ followersCount: 'desc' as const }, { id: 'desc' as const }];
}

export async function listAllBusinesses(
  lang: Lang,
  limit = 48,
  city?: string | null,
  search?: string | null,
  offset = 0,
  filters?: BusinessCatalogFilters,
): Promise<WebBusinessCard[]> {
  try {
    const rows = await prisma.businessProfile.findMany({
      where: businessCatalogWhere(city, search, filters),
      orderBy: businessCatalogOrder(filters?.sort),
      take: limit,
      skip: offset,
      select: businessCardSelect,
    });
    return rows.map((b) => mapBusinessCard(b, lang));
  } catch (error) {
    console.error('[listAllBusinesses]', error);
    return [];
  }
}

export async function countAllBusinesses(
  city?: string | null,
  search?: string | null,
  filters?: BusinessCatalogFilters,
): Promise<number> {
  try {
    return await prisma.businessProfile.count({ where: businessCatalogWhere(city, search, filters) });
  } catch (error) {
    console.error('[countAllBusinesses]', error);
    return 0;
  }
}

export type WebBusinessDetail = WebBusinessCard & {
  userId: number;
  isPublished: boolean;
  subscriptionStatus: string | null;
  followersCount: number;
  linkedListingIds: string | null;
  category: string;
  subcategory: string | null;
  serviceArea: string;
  serviceRadiusKm: number | null;
  address: string | null;
  phone: string | null;
  telegram: string | null;
  instagram: string | null;
  website: string | null;
  workingHours: string | null;
  portfolioImages: string | null;
  fullDescription: string;
  createdAt: string | null;
};

export async function getBusinessById(
  id: number,
  lang: Lang,
  viewerUserId?: number | null,
): Promise<WebBusinessDetail | null> {
  try {
    const b = await prisma.businessProfile.findFirst({
      where: {
        id,
        ...(viewerUserId
          ? { OR: [publishedBusinessWhere, { userId: viewerUserId }] }
          : publishedBusinessWhere),
      },
      select: {
        ...businessCardSelect,
        userId: true,
        isPublished: true,
        subscriptionStatus: true,
        followersCount: true,
        linkedListingIds: true,
        category: true,
        subcategory: true,
        serviceArea: true,
        serviceRadiusKm: true,
        address: true,
        phone: true,
        telegram: true,
        instagram: true,
        website: true,
        workingHours: true,
        portfolioImages: true,
        createdAt: true,
      },
    });
    if (!b) return null;
    const card = mapBusinessCard(b, lang);
    return {
      ...card,
      userId: b.userId,
      isPublished: !!b.isPublished,
      subscriptionStatus: b.subscriptionStatus || null,
      followersCount: Number(b.followersCount || 0),
      linkedListingIds: b.linkedListingIds,
      category: b.category || '',
      subcategory: b.subcategory || null,
      serviceArea: b.serviceArea || 'city_only',
      serviceRadiusKm: b.serviceRadiusKm ?? null,
      address: b.address,
      phone: b.phone,
      telegram: b.telegram,
      instagram: b.instagram,
      website: b.website,
      workingHours: b.workingHours,
      portfolioImages: b.portfolioImages,
      fullDescription: (b.description || '').trim(),
      createdAt: b.createdAt ? b.createdAt.toISOString() : null,
    };
  } catch (error) {
    console.error('[getBusinessById]', error);
    return null;
  }
}

async function tilesForCategories(
  categories: string[],
  lang: Lang,
  city?: string | null,
): Promise<PopularTile[]> {
  const rows = await prisma.listing.findMany({
    where: {
      AND: [publicListingWhere(city), { category: { in: categories } }],
    },
    orderBy: [{ views: 'desc' }, { id: 'desc' }],
    take: 24,
    select: listingSelect,
  });

  const tiles: PopularTile[] = [];
  for (const row of rows) {
    const card = mapListing(row, lang);
    tiles.push(card);
    if (tiles.length >= 4) break;
  }
  return tiles;
}

export async function listPopularCategoryPhotos(
  lang: Lang,
  city?: string | null,
): Promise<PopularBlock[]> {
  try {
    return await Promise.all(
      POPULAR_SOURCES.map(async (source) => ({
        key: source.key,
        href: source.href,
        tiles: await tilesForCategories(source.categories, lang, city),
      })),
    );
  } catch (error) {
    console.error('[listPopularCategoryPhotos]', error);
    return POPULAR_SOURCES.map((source) => ({
      key: source.key,
      href: source.href,
      tiles: [],
    }));
  }
}

export async function listRealtySection(
  lang: Lang,
  city?: string | null,
): Promise<RealtySectionData> {
  const href = '/c/realty';
  try {
    const rows = await prisma.listing.findMany({
      where: {
        AND: [publicListingWhere(city), { category: { in: ['realestate', 'realty'] } }],
      },
      orderBy: [{ views: 'desc' }, { id: 'desc' }],
      take: 8,
      select: listingSelect,
    });

    const cards = rows.map((row) => mapListing(row, lang));
    return {
      href,
      heroImageUrl: cards.find((card) => card.imageUrl)?.imageUrl || null,
      cards: cards.slice(0, 4),
    };
  } catch (error) {
    console.error('[listRealtySection]', error);
    return { href, heroImageUrl: null, cards: [] };
  }
}

export async function listFeedListings(
  lang: Lang,
  limit = 12,
  city?: string | null,
): Promise<{ forYou: WebListingCard[]; newest: WebListingCard[] }> {
  try {
    const where = publicListingWhere(city);
    const [popular, newest] = await Promise.all([
      prisma.listing.findMany({
        where,
        orderBy: [{ views: 'desc' }, { id: 'desc' }],
        take: limit,
        select: listingSelect,
      }),
      prisma.listing.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        select: listingSelect,
      }),
    ]);

    return {
      forYou: popular.map((row) => mapListing(row, lang)),
      newest: newest.map((row) => mapListing(row, lang)),
    };
  } catch (error) {
    console.error('[listFeedListings]', error);
    return { forYou: [], newest: [] };
  }
}
