import { ensureCreatedViaColumn, prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import { categoryListingWhere } from '@/lib/categories';
import { formatPriceLabel, formatRelativeTime } from '@/lib/listing-format';
import { firstPhotoUrl, parseImageList, toPublicUrl } from '@/lib/media';
import { businessHref, listingHref, sellerHref } from '@/lib/urls';
import type { Lang } from '@/lib/i18n';
import type { WebListingCard } from '@/lib/home';
import { isPriceChangeFresh } from '@/lib/price-change';
import { rankSimilarListings } from '@/lib/similar-listings-rank';

const ACTIVE = { in: ['active', 'approved'] };

type ListingDisplayConfig = { mode: 'all' | 'manual'; ids: number[] };

function toPositiveId(value: unknown): number | null {
  if (typeof value === 'bigint') {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value.trim());
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function normalizeListingIds(values: unknown[]): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const value of values) {
    const id = toPositiveId(value);
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Same rules as Mini App: linkedListingIds JSON `{mode,ids}` or legacy id list. */
export function parseListingDisplayConfig(raw: string | null | undefined): ListingDisplayConfig {
  if (!raw?.trim()) return { mode: 'all', ids: [] };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as { mode?: string; ids?: unknown[] };
      if (obj.mode === 'all') return { mode: 'all', ids: [] };
      if (obj.mode === 'manual' && Array.isArray(obj.ids)) {
        return { mode: 'manual', ids: normalizeListingIds(obj.ids) };
      }
    }
    if (Array.isArray(parsed)) {
      return { mode: 'manual', ids: normalizeListingIds(parsed) };
    }
  } catch {
    const ids = normalizeListingIds(raw.split(','));
    if (ids.length) return { mode: 'manual', ids };
  }
  return { mode: 'all', ids: [] };
}

const listingCardSelect = {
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
  status: true,
  views: true,
  category: true,
  subcategory: true,
  profileType: true,
} as const;

/**
 * Public business storefront (Mini App parity):
 * - mode=all → owner's active business listings
 * - mode=manual → selected linked ids (active + profileType=business)
 */
export async function listBusinessVitrine(
  userId: number,
  linkedListingIds: string | null | undefined,
  lang: Lang,
  limit = 60,
): Promise<WebListingCard[]> {
  try {
    const config = parseListingDisplayConfig(linkedListingIds);
    if (config.mode === 'manual') {
      if (!config.ids.length) return [];
      const rows = await prisma.listing.findMany({
        where: {
          id: { in: config.ids },
          status: ACTIVE,
          profileType: 'business',
        },
        select: listingCardSelect,
      });
      const byId = new Map(rows.map((row) => [row.id, mapCard(row, lang)]));
      return config.ids.map((id) => byId.get(id)).filter((c): c is WebListingCard => !!c).slice(0, limit);
    }

    const rows = await prisma.listing.findMany({
      where: {
        userId,
        status: ACTIVE,
        profileType: 'business',
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: listingCardSelect,
    });
    return rows.map((row) => mapCard(row, lang));
  } catch (error) {
    console.error('[listBusinessVitrine]', error);
    return [];
  }
}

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
    description?: string | null;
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
    category?: string | null;
    subcategory?: string | null;
    profileType?: string | null;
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
    category: row.category ?? null,
    subcategory: row.subcategory ?? null,
    description: row.description ?? null,
    profileType: row.profileType === 'business' ? 'business' : 'personal',
  };
}

export async function listCatalog(opts: {
  lang: Lang;
  categorySlug?: string;
  subcategory?: string;
  freeOnly?: boolean;
  search?: string;
  sort?: 'newest' | 'popular' | 'price_low' | 'price_high';
  limit?: number;
  offset?: number;
  userId?: number;
  status?: string;
  profileType?: 'personal' | 'business';
}): Promise<WebListingCard[]> {
  const limit = opts.limit ?? 24;
  const offset = opts.offset ?? 0;
  try {
    const where: Record<string, unknown> = {};
    if (opts.userId) {
      where.userId = opts.userId;
      if (opts.status && opts.status !== 'all') {
        where.status =
          opts.status === 'active' ? { in: ['active', 'approved'] } : opts.status;
      }
      if (opts.profileType === 'business') {
        where.profileType = 'business';
      } else if (opts.profileType === 'personal') {
        where.OR = [{ profileType: 'personal' }, { profileType: null }];
      }
    } else {
      where.status = ACTIVE;
    }
    if (opts.categorySlug) {
      Object.assign(where, categoryListingWhere(opts.categorySlug));
    }
    if (opts.subcategory?.trim()) {
      where.subcategory = opts.subcategory.trim();
    }
    if (opts.freeOnly) {
      where.isFree = true;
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
      select: listingCardSelect,
    });

    return rows.map((row) => mapCard(row, opts.lang));
  } catch (error) {
    console.error('[listCatalog]', error);
    return [];
  }
}

export async function getUserListingStats(
  userId: number,
  profileType?: 'personal' | 'business',
) {
  function withProfile(extra: Record<string, unknown> = {}) {
    if (profileType === 'business') {
      return { userId, profileType: 'business', ...extra };
    }
    if (profileType === 'personal') {
      return {
        userId,
        AND: [
          { OR: [{ profileType: 'personal' }, { profileType: null }] },
          extra,
        ],
      };
    }
    return { userId, ...extra };
  }

  const inactiveStatuses = ['deactivated', 'hidden', 'expired', 'sold', 'rejected'];
  const [total, active, pending, sold, inactive, viewsAgg] = await Promise.all([
    prisma.listing.count({ where: withProfile() }),
    prisma.listing.count({
      where: withProfile({ status: { in: ['active', 'approved'] } }),
    }),
    prisma.listing.count({ where: withProfile({ status: 'pending_moderation' }) }),
    prisma.listing.count({ where: withProfile({ status: 'sold' }) }),
    prisma.listing.count({
      where: withProfile({ status: { in: inactiveStatuses } }),
    }),
    prisma.listing.aggregate({ where: withProfile(), _sum: { views: true } }),
  ]);
  return {
    total,
    active,
    pending,
    sold,
    inactive,
    views: viewsAgg._sum.views || 0,
  };
}

export type ListingSeller = {
  kind: 'user' | 'business';
  id: number;
  userId: number;
  name: string;
  avatar: string | null;
  phone: string | null;
  username: string | null;
  telegram: string | null;
  href: string;
  subtitle: string | null;
  rating: number | null;
  reviewsCount: number | null;
  memberSince: Date | null;
};

export type ListingDetail = {
  id: number;
  title: string;
  description: string;
  priceLabel: string;
  previousPriceLabel: string | null;
  city: string;
  location: string;
  category: string;
  subcategory: string | null;
  condition: string | null;
  views: number;
  favoritesCount: number;
  status: string;
  images: string[];
  timeAgo: string;
  publishedLabel: string;
  isFree: boolean;
  profileType: string;
  seller: ListingSeller;
};

const listingDetailSelect = {
  id: true,
  title: true,
  description: true,
  price: true,
  previousPrice: true,
  priceChangedAt: true,
  currency: true,
  isFree: true,
  category: true,
  subcategory: true,
  condition: true,
  location: true,
  views: true,
  favoriteBoost: true,
  status: true,
  images: true,
  optimizedImages: true,
  profileType: true,
  publishedAt: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      name: true,
      firstName: true,
      lastName: true,
      username: true,
      avatar: true,
      phone: true,
      rating: true,
      reviewsCount: true,
      createdAt: true,
      businessProfile: {
        select: {
          id: true,
          businessName: true,
          logo: true,
          phone: true,
          telegram: true,
          city: true,
          isPublished: true,
          subscriptionStatus: true,
          createdAt: true,
        },
      },
    },
  },
} as const;

export async function getListingDetail(id: number, lang: Lang): Promise<ListingDetail | null> {
  try {
    // Explicit select: avoid selecting columns that may not be migrated yet (e.g. createdVia).
    const row = await prisma.listing.findUnique({
      where: { id },
      select: listingDetailSelect,
    });
    if (!row) return null;

    const paths = [
      ...parseImageList(row.optimizedImages),
      ...parseImageList(row.images),
    ];
    const images = Array.from(
      new Set(paths.map((p) => toPublicUrl(p)).filter((u): u is string => !!u)),
    );

    const user = row.user;
    const personalName = sellerName(user);
    const biz = user.businessProfile;
    const bizVisible =
      !!biz && (biz.isPublished || biz.subscriptionStatus === 'active');
    const useBusiness = row.profileType === 'business' && bizVisible;

    let seller: ListingSeller;
    if (useBusiness && biz) {
      const name = (biz.businessName || personalName).trim();
      seller = {
        kind: 'business',
        id: biz.id,
        userId: user.id,
        name,
        avatar: biz.logo ? toPublicUrl(biz.logo) : user.avatar ? toPublicUrl(user.avatar) : null,
        phone: biz.phone || user.phone,
        username: user.username,
        telegram: biz.telegram,
        href: businessHref(biz.id, name),
        subtitle: biz.city?.trim() || null,
        rating: user.rating ?? null,
        reviewsCount: user.reviewsCount ?? null,
        memberSince: biz.createdAt || user.createdAt,
      };
    } else {
      seller = {
        kind: 'user',
        id: user.id,
        userId: user.id,
        name: personalName,
        avatar: user.avatar ? toPublicUrl(user.avatar) : null,
        phone: user.phone,
        username: user.username,
        telegram: user.username ? `@${user.username}` : null,
        href: sellerHref(user.id, personalName),
        subtitle: user.username ? `@${user.username}` : null,
        rating: user.rating ?? null,
        reviewsCount: user.reviewsCount ?? null,
        memberSince: user.createdAt,
      };
    }

    const favoritesCount =
      (await prisma.favorite.count({ where: { listingId: row.id } }).catch(() => 0)) +
      (row.favoriteBoost || 0);

    const showPrev =
      !!row.previousPrice &&
      row.previousPrice !== row.price &&
      isPriceChangeFresh(row.priceChangedAt);

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      priceLabel: formatPriceLabel(row, lang),
      previousPriceLabel: showPrev
        ? formatPriceLabel(
            {
              price: row.previousPrice || '',
              currency: row.currency,
              isFree: false,
            },
            lang,
          )
        : null,
      city: cityLabel((row.location || '').split(',')[0].trim() || '—', lang),
      location: row.location,
      category: row.category,
      subcategory: row.subcategory,
      condition: row.condition,
      views: row.views,
      favoritesCount,
      status: row.status,
      images,
      timeAgo: formatRelativeTime(row.publishedAt || row.createdAt, lang),
      publishedLabel: (row.publishedAt || row.createdAt).toLocaleDateString(
        lang === 'uk' ? 'uk-UA' : 'ru-RU',
        { day: 'numeric', month: 'long', year: 'numeric' },
      ),
      isFree: row.isFree,
      profileType: row.profileType,
      seller,
    };
  } catch (error) {
    console.error('[getListingDetail]', error);
    return null;
  }
}

export async function listSimilarForListing(
  listing: {
    id: number;
    title: string;
    description: string;
    category: string;
    subcategory: string | null;
    priceLabel: string;
    isFree: boolean;
  },
  lang: Lang,
  limit = 12,
): Promise<WebListingCard[]> {
  try {
    const rows = await prisma.listing.findMany({
      where: {
        status: ACTIVE,
        id: { not: listing.id },
        OR: [
          { category: listing.category },
          ...(listing.subcategory ? [{ subcategory: listing.subcategory }] : []),
        ],
      },
      orderBy: [{ views: 'desc' }, { id: 'desc' }],
      take: 80,
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        subcategory: true,
        price: true,
        currency: true,
        isFree: true,
        location: true,
        images: true,
        optimizedImages: true,
        publishedAt: true,
        createdAt: true,
      },
    });

    const ranked = rankSimilarListings(
      {
        id: listing.id,
        title: listing.title,
        description: listing.description,
        category: listing.category,
        subcategory: listing.subcategory,
        price: listing.priceLabel,
        isFree: listing.isFree,
      },
      rows,
      limit,
    );

    const byId = new Map(rows.map((r) => [r.id, r]));
    return ranked
      .map((c) => byId.get(c.id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r) => mapCard(r, lang));
  } catch (error) {
    console.error('[listSimilarForListing]', error);
    return [];
  }
}

export async function listSellerOtherListings(
  userId: number,
  excludeId: number,
  lang: Lang,
  limit = 12,
): Promise<WebListingCard[]> {
  try {
    const rows = await prisma.listing.findMany({
      where: {
        userId,
        status: ACTIVE,
        id: { not: excludeId },
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: listingCardSelect,
    });
    return rows.map((row) => mapCard(row, lang));
  } catch (error) {
    console.error('[listSellerOtherListings]', error);
    return [];
  }
}

/**
 * Atomically consume free ad or one package slot.
 * Returns false if nothing left. Safe under concurrent requests.
 */
export async function deductListingPackageForUser(userId: number): Promise<boolean> {
  const paidDisabled = process.env.PAID_LISTINGS_DISABLED === '1';
  if (paidDisabled) return true;

  // First free listing
  const free = await prisma.$executeRawUnsafe(
    `UPDATE "User" SET "hasUsedFreeAd" = true, "updatedAt" = NOW()
     WHERE id = ? AND ("hasUsedFreeAd" IS NULL OR "hasUsedFreeAd" = false)`,
    userId,
  );
  if (free) return true;

  const pack = await prisma.$executeRawUnsafe(
    `UPDATE "User"
     SET "listingPackagesBalance" = "listingPackagesBalance" - 1, "updatedAt" = NOW()
     WHERE id = ? AND "listingPackagesBalance" > 0`,
    userId,
  );
  return !!pack;
}

export async function refundListingPackageSlot(userId: number): Promise<void> {
  await prisma.$executeRawUnsafe(
    `UPDATE "User"
     SET "listingPackagesBalance" = "listingPackagesBalance" + 1, "updatedAt" = NOW()
     WHERE id = ? AND "hasUsedFreeAd" = true`,
    userId,
  );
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
  const allowed = await deductListingPackageForUser(userId);
  if (!allowed) {
    throw new Error('NEEDS_PACKAGE');
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  const baseData = {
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
    expiresAt,
  } as const;

  await ensureCreatedViaColumn();

  try {
    try {
      return await prisma.listing.create({
        data: { ...baseData, createdVia: 'web' },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes('createdVia')) throw error;
      return await prisma.listing.create({ data: { ...baseData } });
    }
  } catch (error) {
    // Create failed after deduct — refund package slot (best-effort; free-ad flag stays used)
    await refundListingPackageSlot(userId).catch(() => {});
    throw error;
  }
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
    select: {
      id: true,
      price: true,
      title: true,
      description: true,
      images: true,
      status: true,
    },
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
