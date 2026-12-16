import { prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import { formatPriceLabel, formatRelativeTime } from '@/lib/listing-format';
import { firstPhotoUrl, toPublicUrl } from '@/lib/media';
import { listingHref } from '@/lib/urls';
import type { Lang } from '@/lib/i18n';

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

const ACTIVE = { in: ['active', 'approved'] };

const publishedBusinessWhere = {
  OR: [{ isPublished: true }, { subscriptionStatus: 'active' as const }],
};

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
} as const;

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
    rating: Number(b.user?.rating ?? 5),
    reviewsCount: Number(b.user?.reviewsCount ?? 0),
    initials: initialsFromName(name),
    coverUrl: firstPhotoUrl(b.coverImage),
    logoUrl: b.logo ? toPublicUrl(b.logo) : null,
  };
}

export async function listFeaturedBusinesses(lang: Lang, limit = 12): Promise<WebBusinessCard[]> {
  try {
    const rows = await prisma.businessProfile.findMany({
      where: publishedBusinessWhere,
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

export async function listAllBusinesses(lang: Lang, limit = 48): Promise<WebBusinessCard[]> {
  try {
    const rows = await prisma.businessProfile.findMany({
      where: publishedBusinessWhere,
      orderBy: [{ followersCount: 'desc' }, { id: 'desc' }],
      take: limit,
      select: businessCardSelect,
    });
    return rows.map((b) => mapBusinessCard(b, lang));
  } catch (error) {
    console.error('[listAllBusinesses]', error);
    return [];
  }
}

export type WebBusinessDetail = WebBusinessCard & {
  userId: number;
  linkedListingIds: string | null;
  category: string;
  address: string | null;
  phone: string | null;
  telegram: string | null;
  instagram: string | null;
  website: string | null;
  workingHours: string | null;
  portfolioImages: string | null;
  fullDescription: string;
};

export async function getBusinessById(id: number, lang: Lang): Promise<WebBusinessDetail | null> {
  try {
    const b = await prisma.businessProfile.findFirst({
      where: {
        id,
        ...publishedBusinessWhere,
      },
      select: {
        ...businessCardSelect,
        userId: true,
        linkedListingIds: true,
        category: true,
        address: true,
        phone: true,
        telegram: true,
        instagram: true,
        website: true,
        workingHours: true,
        portfolioImages: true,
      },
    });
    if (!b) return null;
    const card = mapBusinessCard(b, lang);
    return {
      ...card,
      userId: b.userId,
      linkedListingIds: b.linkedListingIds,
      category: b.category || '',
      address: b.address,
      phone: b.phone,
      telegram: b.telegram,
      instagram: b.instagram,
      website: b.website,
      workingHours: b.workingHours,
      portfolioImages: b.portfolioImages,
      fullDescription: (b.description || '').trim(),
    };
  } catch (error) {
    console.error('[getBusinessById]', error);
    return null;
  }
}

async function tilesForCategories(categories: string[], lang: Lang): Promise<PopularTile[]> {
  const rows = await prisma.listing.findMany({
    where: {
      category: { in: categories },
      status: ACTIVE,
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

export async function listPopularCategoryPhotos(lang: Lang): Promise<PopularBlock[]> {
  try {
    return await Promise.all(
      POPULAR_SOURCES.map(async (source) => ({
        key: source.key,
        href: source.href,
        tiles: await tilesForCategories(source.categories, lang),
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

export async function listRealtySection(lang: Lang): Promise<RealtySectionData> {
  const href = '/c/realty';
  try {
    const rows = await prisma.listing.findMany({
      where: {
        category: { in: ['realestate', 'realty'] },
        status: ACTIVE,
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
): Promise<{ forYou: WebListingCard[]; newest: WebListingCard[] }> {
  try {
    const [popular, newest] = await Promise.all([
      prisma.listing.findMany({
        where: { status: ACTIVE },
        orderBy: [{ views: 'desc' }, { id: 'desc' }],
        take: limit,
        select: listingSelect,
      }),
      prisma.listing.findMany({
        where: { status: ACTIVE },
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
