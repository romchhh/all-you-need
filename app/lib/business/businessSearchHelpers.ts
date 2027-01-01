import { prisma } from '@/lib/prisma';
import { normalizePgBoolean, rawQuery, sqlBooleanIsTrue, sqlLikeOp } from '@/lib/dbSql';
import { findUserByTelegramId } from '@/utils/userHelpers';
import { sqlListingSearchableDescription } from '@/lib/listings/searchVariants';
import { ensureBusinessSearchCatalogFresh } from '@/lib/business/businessProfileConsistency';
import { syncBusinessListingProfileTypes } from '@/lib/businessProfileHelpers';
import { businessCityOrGroupSql, cityFilterPatterns } from '@/lib/city/listingCityMatch';
import {
  getCustomDirectionText,
  getBusinessDirectionLabel,
  getBusinessSphereLabel,
  isValidBusinessSphere,
  parseBusinessDirections,
} from '@/lib/businessSphereConstants';
import type { BusinessLang } from '@/lib/businessSphereLabels';

export type BusinessSearchSort = 'relevance' | 'rating';

export type BusinessSearchFilters = {
  search?: string;
  sphere?: string | null;
  direction?: string | null;
  cities?: string[];
  hasPhysicalAddress?: boolean;
  travelsToClient?: boolean;
  worksOnline?: boolean;
  minRating?: number | null;
  sortBy?: BusinessSearchSort;
  limit?: number;
  offset?: number;
  viewerTelegramId?: string | null;
};

export type BusinessSearchResultRow = {
  id: number;
  businessName: string;
  logo: string | null;
  category: string;
  subcategory: string | null;
  description: string;
  city: string;
  address: string | null;
  sellerTelegramId: string;
  rating: number;
  reviewsCount: number;
  followersCount: number;
  isFollowing: boolean;
};

function activeBusinessWhere(): string {
  return `
    TRIM(COALESCE(bp.businessName, '')) <> ''
  AND ${sqlBooleanIsTrue('bp.isPublished')}
  AND COALESCE(bp.subscriptionStatus, '') <> 'draft'
  AND COALESCE(bp.moderationStatus, 'approved') = 'approved'
`;
}

function buildSearchPattern(term: string): string {
  return `%${term.trim().replace(/[%_]/g, '')}%`;
}

function businessSearchTokens(search: string): string[] {
  const trimmed = search.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2) return [];
  const parts = trimmed
    .split(' ')
    .map((token) => token.replace(/[%_]/g, ''))
    .filter((token) => token.length >= 2);
  if (parts.length === 0) return [trimmed.replace(/[%_]/g, '')].filter((t) => t.length >= 2);
  return parts.slice(0, 6);
}

function appendSearchClause(search: string | undefined, params: unknown[]): string {
  const tokens = businessSearchTokens(search || '');
  if (tokens.length === 0) return '';

  const like = sqlLikeOp();
  const listingDescription = sqlListingSearchableDescription('l');
  const groups = tokens.map((token) => {
    const pattern = buildSearchPattern(token);
    params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    return `(
    bp.businessName ${like} ?
    OR bp.category ${like} ?
    OR bp.subcategory ${like} ?
    OR bp.description ${like} ?
    OR EXISTS (
      SELECT 1 FROM Listing l
      WHERE l.userId = bp.userId
        AND COALESCE(l.profileType, 'personal') = 'business'
        AND l.status = 'active'
        AND (
          l.title ${like} ?
          OR ${listingDescription} ${like} ?
          OR l.category ${like} ?
          OR l.subcategory ${like} ?
        )
    )
  )`;
  });

  return ` AND ${groups.join(' AND ')}`;
}

function appendFilterClauses(filters: BusinessSearchFilters, params: unknown[]): string {
  let clause = '';

  if (filters.sphere && isValidBusinessSphere(filters.sphere)) {
    clause += ' AND bp.category = ?';
    params.push(filters.sphere);
  }

  if (filters.direction?.trim()) {
    clause += ` AND bp.subcategory ${sqlLikeOp()} ?`;
    params.push(`%"${filters.direction.trim()}"%`);
  }

  if (filters.cities?.length) {
    const cityGroups = filters.cities.map((rawCity) =>
      businessCityOrGroupSql(cityFilterPatterns(rawCity), params)
    );
    clause += ` AND (${cityGroups.join(' OR ')})`;
  }

  if (filters.hasPhysicalAddress) {
    clause += ` AND bp.address IS NOT NULL AND TRIM(bp.address) != ''`;
  }

  if (filters.travelsToClient) {
    clause += ` AND bp.serviceArea IN ('city_radius', 'all_germany')`;
  }

  if (filters.worksOnline) {
    clause += ` AND bp.website IS NOT NULL AND TRIM(bp.website) != ''`;
  }

  if (filters.minRating != null && filters.minRating > 0) {
    clause += ' AND COALESCE(u.rating, 0) >= ?';
    params.push(filters.minRating);
  }

  return clause;
}

async function resolveViewerUserId(viewerTelegramId?: string | null): Promise<number | null> {
  const trimmed = viewerTelegramId?.trim();
  if (!trimmed) return null;
  const user = await findUserByTelegramId(trimmed);
  return user?.id ?? null;
}

/** PG згортає camelCase-аліаси в isfollowing — читаємо обидва варіанти. */
function rowIsFollowing(row: Record<string, unknown>): boolean {
  const raw = row.isFollowing ?? row.isfollowing;
  if (raw === undefined || raw === null) return false;
  return normalizePgBoolean(raw);
}

export function formatBusinessActivityLine(
  sphereId: string,
  directionsRaw: string | null | undefined,
  lang: BusinessLang,
  maxParts = 3
): string {
  const parts: string[] = [];
  const sphereLabel = getBusinessSphereLabel(sphereId, lang);
  if (sphereLabel) parts.push(sphereLabel);

  const directions = parseBusinessDirections(directionsRaw);
  for (const dir of directions) {
    if (parts.length >= maxParts) break;
    const customText = getCustomDirectionText(dir);
    const resolved = getBusinessDirectionLabel(dir, lang) || customText;
    if (resolved && !parts.includes(resolved)) {
      parts.push(resolved);
    }
  }

  return parts.slice(0, maxParts).join(' · ');
}

export function formatBusinessLocationLine(city: string, address: string | null | undefined): string {
  const cityPart = city?.trim() || '';
  const addressPart = address?.trim() || '';
  if (cityPart && addressPart) return `${cityPart}, ${addressPart}`;
  return cityPart || addressPart;
}

export async function searchBusinessProfiles(
  filters: BusinessSearchFilters
): Promise<{ items: BusinessSearchResultRow[]; total: number }> {
  await ensureBusinessSearchCatalogFresh();

  const limit = Math.min(Math.max(filters.limit ?? 24, 1), 48);
  const offset = Math.max(filters.offset ?? 0, 0);
  const sortBy = filters.sortBy ?? 'relevance';
  const search = filters.search?.trim() || '';

  const whereParams: unknown[] = [];
  const searchClause = appendSearchClause(search, whereParams);
  const filterClause = appendFilterClauses(filters, whereParams);

  const countRows = await rawQuery<Array<{ cnt: bigint | number }>>(
    prisma,
    `SELECT COUNT(DISTINCT bp.id) as cnt
     FROM BusinessProfile bp
     JOIN User u ON u.id = bp.userId
     WHERE ${activeBusinessWhere()}
     ${searchClause}
     ${filterClause}`,
    whereParams
  );

  const total = Number(countRows[0]?.cnt ?? 0);
  if (total === 0) {
    return { items: [], total: 0 };
  }

  const viewerUserId = await resolveViewerUserId(filters.viewerTelegramId);
  const listParams: unknown[] = [];
  if (viewerUserId != null) {
    listParams.push(viewerUserId);
  }
  listParams.push(...whereParams);

  let orderBy = 'ORDER BY followersCount DESC, rating DESC';
  if (sortBy === 'rating') {
    orderBy = 'ORDER BY rating DESC, reviewsCount DESC, followersCount DESC';
  } else if (search) {
    listParams.push(buildSearchPattern(search));
    orderBy = `ORDER BY
      CASE WHEN bp.businessName ${sqlLikeOp()} ? THEN 0 ELSE 1 END,
      rating DESC,
      followersCount DESC`;
  }

  listParams.push(limit, offset);

  const followSelect =
    viewerUserId != null
      ? `CASE WHEN bf.id IS NOT NULL THEN 1 ELSE 0 END as "isFollowing"`
      : `0 as "isFollowing"`;
  const followJoin =
    viewerUserId != null
      ? `LEFT JOIN BusinessFollow bf ON bf.businessProfileId = bp.id AND bf.followerUserId = ?`
      : '';

  const rows = await rawQuery<Array<Record<string, unknown>>>(
    prisma,
    `SELECT
       bp.id,
       bp.businessName,
       bp.logo,
       bp.category,
       bp.subcategory,
       bp.description,
       bp.city,
       bp.address,
       bp.userId as ownerUserId,
       CAST(u.telegramId AS TEXT) as sellerTelegramId,
       COALESCE(u.rating, 0) as rating,
       COALESCE(u.reviewsCount, 0) as reviewsCount,
       COALESCE(bp.followersCount, 0) as followersCount,
       ${followSelect}
     FROM BusinessProfile bp
     JOIN User u ON u.id = bp.userId
     ${followJoin}
     WHERE ${activeBusinessWhere()}
     ${searchClause}
     ${filterClause}
     ${orderBy}
     LIMIT ? OFFSET ?`,
    listParams
  );

  const items: BusinessSearchResultRow[] = rows.map((row) => ({
    id: Number(row.id),
    businessName: String(row.businessName),
    logo: (row.logo as string | null) ?? null,
    category: String(row.category),
    subcategory: (row.subcategory as string | null) ?? null,
    description: String(row.description),
    city: String(row.city),
    address: (row.address as string | null) ?? null,
    sellerTelegramId: String(row.sellerTelegramId),
    rating: Number(row.rating) || 0,
    reviewsCount: Number(row.reviewsCount) || 0,
    followersCount: Number(row.followersCount) || 0,
    isFollowing: rowIsFollowing(row),
  }));

  const ownerIds = [
    ...new Set(
      rows
        .map((row) => Number(row.ownerUserId))
        .filter((id) => Number.isFinite(id) && id > 0)
    ),
  ];
  await Promise.all(ownerIds.map((id) => syncBusinessListingProfileTypes(id).catch(() => undefined)));

  return { items, total };
}

export async function getRecommendedBusinessProfiles(
  limit = 6,
  viewerTelegramId?: string | null
): Promise<BusinessSearchResultRow[]> {
  const { items } = await searchBusinessProfiles({
    sortBy: 'rating',
    limit,
    offset: 0,
    viewerTelegramId,
  });
  return items;
}

/** Бізнеси, на які підписаний користувач (BusinessFollow). */
export async function listFollowedBusinessProfiles(
  viewerTelegramId: string,
  options?: { limit?: number; offset?: number }
): Promise<{ items: BusinessSearchResultRow[]; total: number }> {
  const viewerUserId = await resolveViewerUserId(viewerTelegramId);
  if (viewerUserId == null) {
    return { items: [], total: 0 };
  }

  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 100);
  const offset = Math.max(options?.offset ?? 0, 0);

  const countRows = await rawQuery<Array<{ cnt: bigint | number }>>(
    prisma,
    `SELECT COUNT(*) as cnt
     FROM BusinessFollow bf
     JOIN BusinessProfile bp ON bp.id = bf.businessProfileId
     JOIN User u ON u.id = bp.userId
     WHERE bf.followerUserId = ?
       AND ${activeBusinessWhere()}`,
    [viewerUserId]
  );
  const total = Number(countRows[0]?.cnt ?? 0);
  if (total === 0) {
    return { items: [], total: 0 };
  }

  const rows = await rawQuery<Array<Record<string, unknown>>>(
    prisma,
    `SELECT
       bp.id,
       bp.businessName,
       bp.logo,
       bp.category,
       bp.subcategory,
       bp.description,
       bp.city,
       bp.address,
       CAST(u.telegramId AS TEXT) as sellerTelegramId,
       COALESCE(u.rating, 0) as rating,
       COALESCE(u.reviewsCount, 0) as reviewsCount,
       COALESCE(bp.followersCount, 0) as followersCount,
       1 as "isFollowing"
     FROM BusinessFollow bf
     JOIN BusinessProfile bp ON bp.id = bf.businessProfileId
     JOIN User u ON u.id = bp.userId
     WHERE bf.followerUserId = ?
       AND ${activeBusinessWhere()}
     ORDER BY bf.createdAt DESC
     LIMIT ? OFFSET ?`,
    [viewerUserId, limit, offset]
  );

  const items: BusinessSearchResultRow[] = rows.map((row) => ({
    id: Number(row.id),
    businessName: String(row.businessName),
    logo: (row.logo as string | null) ?? null,
    category: String(row.category),
    subcategory: (row.subcategory as string | null) ?? null,
    description: String(row.description),
    city: String(row.city),
    address: (row.address as string | null) ?? null,
    sellerTelegramId: String(row.sellerTelegramId),
    rating: Number(row.rating) || 0,
    reviewsCount: Number(row.reviewsCount) || 0,
    followersCount: Number(row.followersCount) || 0,
    isFollowing: true,
  }));

  return { items, total };
}
