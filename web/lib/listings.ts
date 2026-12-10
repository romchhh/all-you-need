import { prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import { categoryListingWhere } from '@/lib/categories';
import { formatPriceLabel, formatRelativeTime } from '@/lib/listing-format';
import { firstPhotoUrl, parseImageList, toPublicUrl } from '@/lib/media';
import { listingHref } from '@/lib/urls';
import type { Lang } from '@/lib/i18n';
import type { WebListingCard } from '@/lib/home';

const ACTIVE = { in: ['active', 'approved'] };

function sellerName(user: {
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
}): string {
  if (user.name?.trim()) return user.name.trim();
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (full) return full;
  if (user.username) return `@${user.username}`;
  return 'TradeGround';
}

function mapCard(
  row: {
    id: number;
    title: string;
    price: string;
    currency: string | null;
    isFree: boolean;
    location: string;
    images: string;
    optimizedImages: string | null;
    publishedAt: Date | null;
    createdAt: Date;
    status?: string;
    views?: number;
  },
  lang: Lang,
): WebListingCard {
  const cityRaw = (row.location || '').trim();
  const title = row.title.replace(/\s+/g, ' ').trim().slice(0, 80);
  return {
    id: row.id,
    href: listingHref(row.id, title),
    title,
    priceLabel: formatPriceLabel(row, lang),
    city: cityRaw ? cityLabel(cityRaw.split(',')[0].trim(), lang) : '—',
    imageUrl: firstPhotoUrl(row.optimizedImages, row.images),
    timeAgo: formatRelativeTime(row.publishedAt || row.createdAt, lang),
    status: row.status,
    views: row.views,
  };
}

export async function listCatalog(opts: {
  lang: Lang;
  categorySlug?: string;
  search?: string;
  sort?: 'newest' | 'popular' | 'price_low' | 'price_high';
  limit?: number;
  offset?: number;
  userId?: number;
  status?: string;
}): Promise<WebListingCard[]> {
  const limit = opts.limit ?? 24;
  const offset = opts.offset ?? 0;
  try {
    const where: Record<string, unknown> = {};
    if (opts.userId) {
      where.userId = opts.userId;
      if (opts.status && opts.status !== 'all') where.status = opts.status;
    } else {
      where.status = ACTIVE;
    }
    if (opts.categorySlug) {
      Object.assign(where, categoryListingWhere(opts.categorySlug));
    }
    if (opts.search?.trim()) {
      where.OR = [
        { title: { contains: opts.search.trim(), mode: 'insensitive' } },
        { description: { contains: opts.search.trim(), mode: 'insensitive' } },
      ];
    }

    let orderBy: object | object[] = [{ publishedAt: 'desc' }, { id: 'desc' }];
    if (opts.sort === 'popular') orderBy = [{ views: 'desc' }, { id: 'desc' }];
    if (opts.sort === 'price_low') orderBy = [{ price: 'asc' }];
    if (opts.sort === 'price_high') orderBy = [{ price: 'desc' }];

    const rows = await prisma.listing.findMany({
      where,
      orderBy: opts.userId ? [{ updatedAt: 'desc' }, { id: 'desc' }] : orderBy,
      take: limit,
      skip: offset,
      select: {
        id: true,
        title: true,
        price: true,
        currency: true,
        isFree: true,
        location: true,
        images: true,
        optimizedImages: true,
        publishedAt: true,
        createdAt: true,
        status: true,
        views: true,
      },
    });

    return rows.map((row) => mapCard(row, opts.lang));
  } catch (error) {
    console.error('[listCatalog]', error);
    return [];
  }
}

export async function getUserListingStats(userId: number) {
  const [total, active, pending, sold, viewsAgg] = await Promise.all([
    prisma.listing.count({ where: { userId } }),
    prisma.listing.count({ where: { userId, status: { in: ['active', 'approved'] } } }),
    prisma.listing.count({ where: { userId, status: 'pending_moderation' } }),
    prisma.listing.count({ where: { userId, status: 'sold' } }),
    prisma.listing.aggregate({ where: { userId }, _sum: { views: true } }),
  ]);
  return {
    total,
    active,
    pending,
    sold,
    views: viewsAgg._sum.views || 0,
  };
}

export type ListingDetail = {
  id: number;
  title: string;
  description: string;
  priceLabel: string;
  city: string;
  location: string;
  category: string;
  subcategory: string | null;
  condition: string | null;
  views: number;
  status: string;
  images: string[];
  timeAgo: string;
  isFree: boolean;
  profileType: string;
  seller: {
    id: number;
    name: string;
    avatar: string | null;
    phone: string | null;
    username: string | null;
  };
};

export async function getListingDetail(id: number, lang: Lang): Promise<ListingDetail | null> {
  try {
    const row = await prisma.listing.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            firstName: true,
            lastName: true,
            username: true,
            avatar: true,
            phone: true,
          },
        },
      },
    });
    if (!row) return null;

    const paths = [
      ...parseImageList(row.optimizedImages),
      ...parseImageList(row.images),
    ];
    const images = Array.from(
      new Set(paths.map((p) => toPublicUrl(p)).filter((u): u is string => !!u)),
    );

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      priceLabel: formatPriceLabel(row, lang),
      city: cityLabel((row.location || '').split(',')[0].trim() || '—', lang),
      location: row.location,
      category: row.category,
      subcategory: row.subcategory,
      condition: row.condition,
      views: row.views,
      status: row.status,
      images,
      timeAgo: formatRelativeTime(row.publishedAt || row.createdAt, lang),
      isFree: row.isFree,
      profileType: row.profileType,
      seller: {
        id: row.user.id,
        name: sellerName(row.user),
        avatar: row.user.avatar ? toPublicUrl(row.user.avatar) : null,
        phone: row.user.phone,
        username: row.user.username,
      },
    };
  } catch (error) {
    console.error('[getListingDetail]', error);
    return null;
  }
}

export async function createListingForUser(
  userId: number,
  data: {
    title: string;
    description: string;
    price: string;
    currency: string;
    isFree: boolean;
    category: string;
    subcategory?: string;
    location: string;
    condition?: string;
    autoRenew?: boolean;
    profileType?: string;
    imagesJson?: string;
  },
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { listingPackagesBalance: true, hasUsedFreeAd: true },
  });
  if (!user) throw new Error('USER_NOT_FOUND');

  const listing = await prisma.listing.create({
    data: {
      userId,
      title: data.title.trim(),
      description: data.description.trim(),
      price: data.isFree ? '0' : data.price.trim(),
      currency: data.currency || 'EUR',
      isFree: data.isFree,
      category: data.category,
      subcategory: data.subcategory || null,
      location: data.location.trim(),
      condition: data.condition || null,
      autoRenew: !!data.autoRenew,
      profileType: data.profileType === 'business' ? 'business' : 'personal',
      images: data.imagesJson || '[]',
      status: 'pending_moderation',
      moderationStatus: 'pending',
    },
  });

  if (!user.hasUsedFreeAd) {
    await prisma.user.update({
      where: { id: userId },
      data: { hasUsedFreeAd: true },
    });
  } else if (user.listingPackagesBalance > 0) {
    await prisma.user.update({
      where: { id: userId },
      data: { listingPackagesBalance: { decrement: 1 } },
    });
  }

  return listing;
}

export async function updateListingForUser(
  userId: number,
  listingId: number,
  data: Partial<{
    title: string;
    description: string;
    price: string;
    currency: string;
    isFree: boolean;
    category: string;
    subcategory: string | null;
    location: string;
    condition: string | null;
    autoRenew: boolean;
    imagesJson: string;
    status: string;
  }>,
) {
  const existing = await prisma.listing.findFirst({
    where: { id: listingId, userId },
  });
  if (!existing) return null;

  const priceChanged =
    data.price != null && data.price.trim() !== existing.price && !data.isFree;
  const contentChanged = !!(data.title || data.description || data.imagesJson);
  const closingStatus = data.status === 'sold' || data.status === 'deactivated';
  // Content edits go back to moderation (Mini App parity), unless closing the listing.
  const nextStatus = closingStatus
    ? data.status
    : contentChanged && !priceChanged
      ? 'pending_moderation'
      : data.status;

  return prisma.listing.update({
    where: { id: listingId },
    data: {
      ...(data.title != null ? { title: data.title.trim() } : {}),
      ...(data.description != null ? { description: data.description.trim() } : {}),
      ...(data.price != null ? { price: data.isFree ? '0' : data.price.trim() } : {}),
      ...(data.currency != null ? { currency: data.currency } : {}),
      ...(data.isFree != null ? { isFree: data.isFree } : {}),
      ...(data.category != null ? { category: data.category } : {}),
      ...(data.subcategory !== undefined ? { subcategory: data.subcategory } : {}),
      ...(data.location != null ? { location: data.location.trim() } : {}),
      ...(data.condition !== undefined ? { condition: data.condition } : {}),
      ...(data.autoRenew != null ? { autoRenew: data.autoRenew } : {}),
      ...(data.imagesJson != null ? { images: data.imagesJson } : {}),
      ...(nextStatus != null ? { status: nextStatus } : {}),
      ...(contentChanged && !closingStatus && !priceChanged
        ? { moderationStatus: 'pending' }
        : {}),
      ...(priceChanged
        ? { previousPrice: existing.price, priceChangedAt: new Date() }
        : {}),
    },
  });
}
