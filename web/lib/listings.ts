import { ensureBusinessModerationColumns, ensureCreatedViaColumn, prisma } from '@/lib/prisma';
import { cityLabel } from '@/lib/cities';
import { categoryListingWhere, JOB_SUBCATEGORIES, WEB_CATEGORIES } from '@/lib/categories';
import { formatPriceLabel, formatRelativeTime } from '@/lib/listing-format';
import { firstPhotoUrl, parseImageList, toPublicUrl } from '@/lib/media';
import { businessHref, listingHref, sellerHref } from '@/lib/urls';
import type { Lang } from '@/lib/i18n';
import type { WebListingCard } from '@/lib/home';
import { isPriceChangeFresh } from '@/lib/price-change';
import { rankSimilarListings } from '@/lib/similar-listings-rank';
import { listingCityWhere, publicListingWhere } from '@/lib/catalog-filters';
import { isBusinessProfilePubliclyVisible } from '@/lib/business-visibility';
import { catalogPromoRank } from '@/lib/listing-status';
import {
  expandCyrillicSearchForms,
  extractOriginalPostUrl,
  resolveListingContactUsername,
  searchTokens,
  stripListingSearchMeta,
} from '@/lib/search-variants';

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
  promotionType: true,
  promotionEnds: true,
  autoRenew: true,
  expiresAt: true,
  rejectionReason: true,
  user: {
    select: {
      businessProfile: {
        select: { isPublished: true, subscriptionStatus: true, moderationStatus: true },
      },
    },
  },
} as const;

export function effectiveListingProfileType(
  profileType: string | null | undefined,
  businessProfile:
    | { isPublished: boolean; subscriptionStatus: string | null; moderationStatus?: string | null }
    | null
    | undefined,
): 'personal' | 'business' {
  return profileType === 'business' && isBusinessProfilePubliclyVisible(businessProfile)
    ? 'business'
    : 'personal';
}

/**
 * Public business storefront (Mini App parity):
 * - mode=all → owner's active business listings
 * - mode=manual → selected linked ids (active + profileType=business)
 */
export async function listBusinessVitrine(
  userId: number,
  linkedListingIds: string | null | undefined,
  lang: Lang,
  limit = 200,
): Promise<WebListingCard[]> {
  try {
    const config = parseListingDisplayConfig(linkedListingIds);
    if (config.mode === 'manual') {
      if (!config.ids.length) return [];
      const rows = await prisma.listing.findMany({
        where: {
          AND: [
            publicListingWhere(),
            { id: { in: config.ids }, profileType: 'business' },
          ],
        },
        select: listingCardSelect,
      });
      const byId = new Map(rows.map((row) => [row.id, mapCard(row, lang)]));
      return config.ids.map((id) => byId.get(id)).filter((c): c is WebListingCard => !!c).slice(0, limit);
    }

    const rows = await prisma.listing.findMany({
      where: {
        AND: [publicListingWhere(), { userId, profileType: 'business' }],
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
    promotionType?: string | null;
    promotionEnds?: Date | null;
    autoRenew?: boolean | null;
    expiresAt?: Date | null;
    rejectionReason?: string | null;
    user?: {
      businessProfile: {
        isPublished: boolean;
        subscriptionStatus: string | null;
        moderationStatus?: string | null;
      } | null;
    } | null;
  },
  lang: Lang,
  opts?: { storedProfileType?: boolean },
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
    description: row.description ? stripListingSearchMeta(row.description) : null,
    profileType: opts?.storedProfileType
      ? row.profileType === 'business'
        ? 'business'
        : 'personal'
      : effectiveListingProfileType(row.profileType, row.user?.businessProfile),
    promotionType: row.promotionType ?? null,
    promotionEnds: row.promotionEnds ? new Date(row.promotionEnds).toISOString() : null,
    autoRenew: !!row.autoRenew,
    expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
    rejectionReason: row.rejectionReason ?? null,
  };
}

export type CatalogQuery = {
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
  city?: string | null;
  condition?: string;
  currency?: string;
  priceMin?: number;
  priceMax?: number;
  /** Owner cabinet: keep stored personal/business type instead of public visibility. */
  storedProfileType?: boolean;
};

function buildCatalogAnd(opts: CatalogQuery): Record<string, unknown>[] {
  const and: Record<string, unknown>[] = [];
  if (opts.userId) {
    and.push({ userId: opts.userId });
    if (opts.status && opts.status !== 'all') {
      if (opts.status === 'deactivated') {
        and.push({ status: { in: ['deactivated', 'hidden'] } });
      } else if (opts.status === 'active') {
        and.push({ status: { in: ['active', 'approved'] } });
      } else {
        and.push({ status: opts.status });
      }
    }
    if (opts.profileType === 'business') {
      and.push({ profileType: 'business' });
    } else if (opts.profileType === 'personal') {
      and.push({ profileType: { not: 'business' } });
    }
  } else {
    and.push(publicListingWhere(opts.city));
  }
  if (opts.categorySlug) {
    and.push(categoryListingWhere(opts.categorySlug));
  }
  if (opts.subcategory?.trim()) {
    and.push({ subcategory: opts.subcategory.trim() });
  }
  if (opts.freeOnly) {
    and.push({ isFree: true });
  }
  if (opts.condition?.trim()) {
    const condition = opts.condition.trim().toLowerCase();
    if (condition === 'new') and.push({ condition: 'new' });
    else if (condition === 'used') {
      and.push({ condition: { in: ['used', 'good', 'like_new', 'fair'] } });
    }
  }
  if (opts.currency?.trim()) {
    and.push({ currency: opts.currency.trim().toUpperCase() });
  }
  if (opts.search?.trim()) {
    const tokens = searchTokens(opts.search);
    const needles = tokens.length ? tokens : [opts.search.trim()];
    for (const token of needles) {
      const forms = expandCyrillicSearchForms(token);
      and.push({
        OR: forms.flatMap((form) => [
          { title: { contains: form, mode: 'insensitive' } },
          { description: { contains: form, mode: 'insensitive' } },
          { location: { contains: form, mode: 'insensitive' } },
        ]),
      });
    }
  }
  const cityWhere = opts.userId ? listingCityWhere(opts.city) : null;
  if (cityWhere) and.push(cityWhere);
  return and;
}

function catalogWhere(opts: CatalogQuery): Record<string, unknown> {
  const and = buildCatalogAnd(opts);
  return and.length === 1 ? and[0] : { AND: and };
}

function parseNumericPrice(raw: string | null | undefined): number | null {
  if (!raw) return null;
  if (/договор|договір|negotiable|по договор/i.test(raw)) return null;
  const n = Number(String(raw).replace(/[^\d.,]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function matchesPriceRange(
  row: { price: string; isFree: boolean },
  min?: number,
  max?: number,
): boolean {
  if (min == null && max == null) return true;
  if (row.isFree) return min == null || min <= 0;
  const price = parseNumericPrice(row.price);
  if (price == null) return true;
  if (min != null && price < min) return false;
  if (max != null && price > max) return false;
  return true;
}

function sortPublicCatalogRows<
  T extends {
    id: number;
    price: string;
    isFree: boolean;
    views: number;
    publishedAt: Date | null;
    createdAt?: Date;
    promotionType: string | null;
    promotionEnds: Date | null;
  },
>(rows: T[], sort: CatalogQuery['sort']): T[] {
  return [...rows].sort((a, b) => {
    const promo = catalogPromoRank(a.promotionType, a.promotionEnds) - catalogPromoRank(b.promotionType, b.promotionEnds);
    if (promo !== 0) return promo;
    if (sort === 'popular') return b.views - a.views || b.id - a.id;
    if (sort === 'price_low' || sort === 'price_high') {
      const pa = a.isFree ? 0 : parseNumericPrice(a.price);
      const pb = b.isFree ? 0 : parseNumericPrice(b.price);
      if (pa == null && pb == null) return b.id - a.id;
      if (pa == null) return 1;
      if (pb == null) return -1;
      return sort === 'price_low' ? pa - pb || b.id - a.id : pb - pa || b.id - a.id;
    }
    const ta = (a.publishedAt || a.createdAt || new Date(0)).getTime();
    const tb = (b.publishedAt || b.createdAt || new Date(0)).getTime();
    return tb - ta || b.id - a.id;
  });
}

async function listCatalogPublicRanked(
  opts: CatalogQuery,
  where: Record<string, unknown>,
): Promise<WebListingCard[]> {
  const limit = opts.limit ?? 24;
  const offset = opts.offset ?? 0;
  const rows = await prisma.listing.findMany({
    where,
    select: {
      id: true,
      price: true,
      isFree: true,
      views: true,
      publishedAt: true,
      createdAt: true,
      promotionType: true,
      promotionEnds: true,
    },
  });
  const filtered = rows.filter((row) => matchesPriceRange(row, opts.priceMin, opts.priceMax));
  const pageIds = sortPublicCatalogRows(filtered, opts.sort)
    .slice(offset, offset + limit)
    .map((row) => row.id);
  if (!pageIds.length) return [];
  const full = await prisma.listing.findMany({
    where: { id: { in: pageIds } },
    select: listingCardSelect,
  });
  const byId = new Map(full.map((row) => [row.id, row]));
  return pageIds
    .map((id) => byId.get(id))
    .filter((row): row is NonNullable<typeof row> => !!row)
    .map((row) => mapCard(row, opts.lang));
}

export async function countCatalog(opts: Omit<CatalogQuery, 'lang' | 'limit' | 'offset' | 'sort'> & { lang?: Lang; sort?: CatalogQuery['sort'] }): Promise<number> {
  try {
    const query = { ...opts, lang: opts.lang || 'ru' } as CatalogQuery;
    const where = catalogWhere(query);
    if (opts.priceMin != null || opts.priceMax != null) {
      const rows = await prisma.listing.findMany({
        where,
        select: { price: true, isFree: true },
      });
      return rows.filter((row) => matchesPriceRange(row, opts.priceMin, opts.priceMax)).length;
    }
    return await prisma.listing.count({ where });
  } catch (error) {
    console.error('[countCatalog]', error);
    throw error;
  }
}

export async function listCatalog(opts: CatalogQuery): Promise<WebListingCard[]> {
  const limit = opts.limit ?? 24;
  const offset = opts.offset ?? 0;
  try {
    await ensureBusinessModerationColumns();
    const where = catalogWhere(opts);

    if (!opts.userId) {
      return listCatalogPublicRanked(opts, where);
    }

    const rows = await prisma.listing.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      skip: offset,
      select: listingCardSelect,
    });

    return rows.map((row) => mapCard(row, opts.lang, { storedProfileType: !!opts.storedProfileType }));
  } catch (error) {
    console.error('[listCatalog]', error);
    throw error;
  }
}

export async function listPublicCardsByIds(
  ids: number[],
  lang: Lang,
  opts?: { includeUnavailable?: boolean },
): Promise<WebListingCard[]> {
  if (!ids.length) return [];
  const rows = await prisma.listing.findMany({
    where: opts?.includeUnavailable ? { id: { in: ids } } : { AND: [publicListingWhere(), { id: { in: ids } }] },
    select: listingCardSelect,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids
    .map((id) => byId.get(id))
    .filter((row): row is NonNullable<typeof row> => !!row)
    .map((row) => mapCard(row, lang));
}

export async function listOwnerCategorySlugs(
  userId: number,
  profileType?: 'personal' | 'business',
): Promise<string[]> {
  const rows = await prisma.listing.findMany({
    where: {
      userId,
      ...(profileType === 'business'
        ? { profileType: 'business' }
        : profileType === 'personal'
          ? { profileType: { not: 'business' } }
          : {}),
    },
    select: { category: true, subcategory: true },
    take: 500,
  });
  const present = new Set<string>();
  for (const row of rows) {
    const category = row.category || '';
    const subcategory = row.subcategory || '';
    const isJob = JOB_SUBCATEGORIES.includes(subcategory as (typeof JOB_SUBCATEGORIES)[number]);
    for (const cat of WEB_CATEGORIES) {
      if (!cat.dbIds.includes(category)) continue;
      if (cat.id === 'jobs' && isJob) present.add(cat.slug);
      else if (cat.id === 'services' && category === 'services_work' && !isJob) present.add(cat.slug);
      else if (cat.id !== 'jobs' && cat.id !== 'services') present.add(cat.slug);
    }
  }
  return WEB_CATEGORIES.map((cat) => cat.slug).filter((slug) => present.has(slug));
}

export async function getUserListingStats(
  userId: number,
  profileType?: 'personal' | 'business',
  categorySlug?: string,
) {
  const categoryWhere =
    categorySlug && categorySlug !== 'all' ? categoryListingWhere(categorySlug) : {};
  function withProfile(extra: Record<string, unknown> = {}) {
    const scoped = { ...categoryWhere, ...extra };
    if (profileType === 'business') {
      return { userId, profileType: 'business', ...scoped };
    }
    if (profileType === 'personal') {
      return {
        userId,
        AND: [
          { profileType: { not: 'business' } },
          scoped,
        ],
      };
    }
    return { userId, ...scoped };
  }

  const inactiveStatuses = ['deactivated', 'hidden', 'expired', 'sold', 'rejected'];
  const [total, active, pending, sold, inactive, rejected, expired, deactivated, viewsAgg] =
    await Promise.all([
    prisma.listing.count({ where: withProfile() }),
    prisma.listing.count({
      where: withProfile({ status: { in: ['active', 'approved'] } }),
    }),
    prisma.listing.count({ where: withProfile({ status: 'pending_moderation' }) }),
    prisma.listing.count({ where: withProfile({ status: 'sold' }) }),
    prisma.listing.count({
      where: withProfile({ status: { in: inactiveStatuses } }),
    }),
    prisma.listing.count({ where: withProfile({ status: 'rejected' }) }),
    prisma.listing.count({ where: withProfile({ status: 'expired' }) }),
    prisma.listing.count({
      where: withProfile({ status: { in: ['deactivated', 'hidden'] } }),
    }),
    prisma.listing.aggregate({ where: withProfile(), _sum: { views: true } }),
  ]);
  return {
    total,
    active,
    pending,
    sold,
    inactive,
    rejected,
    expired,
    deactivated,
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
  expiresAt: string | null;
  autoRenew: boolean;
  promotionType: string | null;
  promotionEnds: string | null;
  userId: number;
  originalPostUrl: string | null;
  contactUsername: string | null;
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
  expiresAt: true,
  autoRenew: true,
  promotionType: true,
  promotionEnds: true,
  userId: true,
  publishedAt: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      name: true,
      firstName: true,
      lastName: true,
      username: true,
      telegramId: true,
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
          moderationStatus: true,
          createdAt: true,
        },
      },
    },
  },
} as const;

export async function getListingDetail(id: number, lang: Lang): Promise<ListingDetail | null> {
  await ensureBusinessModerationColumns();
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
    const bizVisible = isBusinessProfilePubliclyVisible(biz);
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
        rating: (user.reviewsCount ?? 0) > 0 ? user.rating ?? null : null,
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
        rating: (user.reviewsCount ?? 0) > 0 ? user.rating ?? null : null,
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
      description: stripListingSearchMeta(row.description) || row.description,
      originalPostUrl: extractOriginalPostUrl(row.description),
      contactUsername: resolveListingContactUsername({
        sellerUsername: user.username,
        description: row.description,
        businessTelegram: useBusiness ? biz?.telegram : null,
      }),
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
      expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
      autoRenew: !!row.autoRenew,
      promotionType: row.promotionType || null,
      promotionEnds: row.promotionEnds ? new Date(row.promotionEnds).toISOString() : null,
      userId: row.userId,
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
    location?: string | null;
  },
  lang: Lang,
  limit = 12,
  _city?: string | null,
  offset = 0,
): Promise<WebListingCard[]> {
  try {
    const rows = await prisma.listing.findMany({
      where: {
        AND: [
          publicListingWhere(),
          { id: { not: listing.id } },
          {
            OR: [
              { category: listing.category },
              ...(listing.subcategory ? [{ subcategory: listing.subcategory }] : []),
            ],
          },
        ],
      },
      orderBy: [{ views: 'desc' }, { id: 'desc' }],
      take: 120,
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
        profileType: true,
        user: {
          select: {
            businessProfile: {
              select: { isPublished: true, subscriptionStatus: true, moderationStatus: true },
            },
          },
        },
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
      Math.max(limit + offset, limit),
    );

    const byId = new Map(rows.map((r) => [r.id, r]));
    return ranked
      .map((c) => byId.get(c.id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .slice(offset, offset + limit)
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
  sellerKind: 'business' | 'user' = 'user',
  offset = 0,
): Promise<WebListingCard[]> {
  try {
    const rows = await prisma.listing.findMany({
      where: {
        AND: [publicListingWhere(), { userId, id: { not: excludeId } }],
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: Math.max((limit + offset) * 3, 24),
      select: listingCardSelect,
    });
    return rows
      .map((row) => mapCard(row, lang))
      .filter((card) =>
        sellerKind === 'business' ? card.profileType === 'business' : card.profileType !== 'business',
      )
      .slice(offset, offset + limit);
  } catch (error) {
    console.error('[listSellerOtherListings]', error);
    return [];
  }
}

export type PackageConsume = 'free' | 'pack' | 'ok' | false;

/**
 * Atomically consume free ad or one package slot.
 * Returns false if nothing left. Safe under concurrent requests.
 */
export async function deductListingPackageForUser(userId: number): Promise<PackageConsume> {
  const paidDisabled = process.env.PAID_LISTINGS_DISABLED === '1';
  if (paidDisabled) return 'ok';

  // First free listing
  const free = await prisma.$executeRawUnsafe(
    `UPDATE "User" SET "hasUsedFreeAd" = true, "updatedAt" = NOW()
     WHERE id = ? AND ("hasUsedFreeAd" IS NULL OR "hasUsedFreeAd" = false)`,
    userId,
  );
  if (free) return 'free';

  const pack = await prisma.$executeRawUnsafe(
    `UPDATE "User"
     SET "listingPackagesBalance" = "listingPackagesBalance" - 1, "updatedAt" = NOW()
     WHERE id = ? AND "listingPackagesBalance" > 0`,
    userId,
  );
  return pack ? 'pack' : false;
}

export async function refundListingPackageSlot(
  userId: number,
  consumed: PackageConsume = 'pack',
): Promise<void> {
  if (consumed === 'free') {
    await prisma.$executeRawUnsafe(
      `UPDATE "User"
       SET "hasUsedFreeAd" = false, "updatedAt" = NOW()
       WHERE id = ?`,
      userId,
    );
    return;
  }
  if (consumed === 'ok') return;
  await prisma.$executeRawUnsafe(
    `UPDATE "User"
     SET "listingPackagesBalance" = "listingPackagesBalance" + 1, "updatedAt" = NOW()
     WHERE id = ?`,
    userId,
  );
}

export async function userHasPublishedBusiness(userId: number): Promise<boolean> {
  await ensureBusinessModerationColumns();
  const biz = await prisma.businessProfile.findUnique({
    where: { userId },
    select: { isPublished: true, subscriptionStatus: true, moderationStatus: true },
  });
  return isBusinessProfilePubliclyVisible(biz);
}

/** Apply manual vitrine selection after the business becomes publicly visible. */
export async function applyManualBusinessListings(userId: number): Promise<void> {
  const biz = await prisma.businessProfile.findUnique({
    where: { userId },
    select: { linkedListingIds: true, isPublished: true, subscriptionStatus: true, moderationStatus: true },
  });
  if (!isBusinessProfilePubliclyVisible(biz) || !biz) return;
  const config = parseListingDisplayConfig(biz.linkedListingIds);
  if (config.mode !== 'manual' || config.ids.length === 0) return;
  await prisma.listing.updateMany({
    where: { userId, id: { in: config.ids } },
    data: { profileType: 'business', updatedAt: new Date() },
  });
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
  let profileType: 'personal' | 'business' = 'personal';
  if (data.profileType === 'business') {
    const ok = await userHasPublishedBusiness(userId);
    if (!ok) throw new Error('BUSINESS_REQUIRED');
    profileType = 'business';
  }

  const consumed = await deductListingPackageForUser(userId);
  if (!consumed) {
    throw new Error('NEEDS_PACKAGE');
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  const negotiable = /договор|договір|negotiable|по договор/i.test(data.price || '');
  const baseData = {
    userId,
    title: data.title.trim(),
    description: data.description.trim(),
    price: data.isFree ? '0' : negotiable ? 'Договір' : data.price.trim(),
    currency: data.currency || 'EUR',
    isFree: data.isFree,
    category: data.category,
    subcategory: data.subcategory || null,
    location: data.location.trim(),
    condition: data.condition || null,
    autoRenew: !!data.autoRenew,
    profileType,
    images: data.imagesJson || '[]',
    status: 'pending_moderation',
    moderationStatus: 'pending',
    expiresAt,
  } as const;

  await ensureCreatedViaColumn();
  await ensureBusinessModerationColumns();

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
    await refundListingPackageSlot(userId, consumed).catch(() => {});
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
    profileType: string;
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
      category: true,
      subcategory: true,
      location: true,
      condition: true,
    },
  });
  if (!existing) return null;

  const nextPrice =
    data.price != null
      ? data.isFree
        ? '0'
        : /договор|договір|negotiable|по договор/i.test(data.price)
          ? 'Договір'
          : data.price.trim()
      : undefined;
  const priceChanged =
    nextPrice != null && nextPrice !== existing.price && !data.isFree;
  const contentChanged =
    (data.title != null && data.title.trim() !== existing.title) ||
    (data.description != null && data.description.trim() !== existing.description) ||
    (data.imagesJson != null && data.imagesJson !== existing.images) ||
    (data.category != null && data.category !== existing.category) ||
    (data.subcategory !== undefined && (data.subcategory || null) !== existing.subcategory) ||
    (data.location != null && data.location.trim() !== existing.location) ||
    (data.condition !== undefined && (data.condition || null) !== existing.condition);

  const allowedOwnerStatus = new Set(['sold', 'deactivated', 'pending_moderation']);
  const requestedStatus =
    data.status && allowedOwnerStatus.has(data.status) ? data.status : undefined;
  const closingStatus = requestedStatus === 'sold' || requestedStatus === 'deactivated';
  // Content edits go back to moderation (Mini App parity), unless closing the listing.
  // Owners cannot self-approve a listing by sending status=active.
  const nextStatus = closingStatus
    ? requestedStatus
    : contentChanged
      ? 'pending_moderation'
      : requestedStatus;

  let nextProfileType: string | undefined;
  if (data.profileType != null) {
    if (data.profileType === 'business') {
      const ok = await userHasPublishedBusiness(userId);
      if (!ok) throw new Error('BUSINESS_REQUIRED');
      nextProfileType = 'business';
    } else {
      nextProfileType = 'personal';
    }
  }

  return prisma.listing.update({
    where: { id: listingId },
    data: {
      ...(data.title != null ? { title: data.title.trim() } : {}),
      ...(data.description != null ? { description: data.description.trim() } : {}),
      ...(nextPrice != null ? { price: nextPrice } : {}),
      ...(data.currency != null ? { currency: data.currency } : {}),
      ...(data.isFree != null ? { isFree: data.isFree } : {}),
      ...(data.category != null ? { category: data.category } : {}),
      ...(data.subcategory !== undefined ? { subcategory: data.subcategory } : {}),
      ...(data.location != null ? { location: data.location.trim() } : {}),
      ...(data.condition !== undefined ? { condition: data.condition } : {}),
      ...(data.autoRenew != null ? { autoRenew: data.autoRenew } : {}),
      ...(data.imagesJson != null ? { images: data.imagesJson, optimizedImages: '[]' } : {}),
      ...(nextProfileType != null ? { profileType: nextProfileType } : {}),
      ...(nextStatus != null ? { status: nextStatus } : {}),
      ...(contentChanged && !closingStatus ? { moderationStatus: 'pending' } : {}),
      ...(priceChanged
        ? { previousPrice: existing.price, priceChangedAt: new Date() }
        : {}),
    },
  });
}
