import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  sqlDatetimeCompare,
  sqlListingAutoRenewSelect,
  sqlLikeOp,
  normalizeTelegramIdForDb,
} from '@/lib/dbSql';
import { normalizeCityInput } from '@/lib/city/cityNormalization';
import { trackUserActivity } from '@/utils/trackActivity';
import { executeInClause } from '@/utils/dbHelpers';
import { listingTimeFieldsForApi, parseDbDate } from '@/utils/parseDbDate';
import {
  LISTING_FAVORITES_COUNT_SQL,
  LISTING_FAVORITES_JOIN_SQL,
  LISTING_FAVORITES_COUNT_FROM_JOIN_SQL,
} from '@/lib/listingFavoritesCountSql';
import { parseJsonArrayField, resolveStoredListingImages } from '@/lib/listings/imageStorage';
import {
  buildBazaarCatalogCacheKey,
  getBazaarCatalogServerCache,
  setBazaarCatalogServerCache,
} from '@/lib/listings/bazaarCatalogServerCache';
import {
  appendCatalogFiltersToWhere,
  parseConditionParam,
  parseOptionalInt,
} from '@/lib/listings/catalogFilters';
import { appendListingTextSearch, listingMatchesSearchQuery } from '@/lib/listings/searchVariants';
import {
  sendListingAutoRenewedNotification,
  sendListingExpiredNotification,
} from '@/lib/telegram/telegramNotifications';

// force-dynamic: Next route cache off; каталог прискорюємо in-memory bazaarCatalogServerCache
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Функція для конвертації старих значень стану в нові
function normalizeCondition(condition: string | null): 'new' | 'used' | null {
  if (!condition) return null;
  if (condition === 'new') return 'new';
  // Конвертуємо всі старі значення (like_new, good, fair) в 'used'
  return 'used';
}

function listingRowValue(listing: Record<string, unknown> | any, key: string): unknown {
  if (!listing) return undefined;
  if (listing[key] !== undefined && listing[key] !== null) return listing[key];
  const lower = key.toLowerCase();
  if (listing[lower] !== undefined && listing[lower] !== null) return listing[lower];
  return listing[key];
}

function listingProfileTypeFromRow(listing: any): 'personal' | 'business' {
  return String(listingRowValue(listing, 'profileType') || '') === 'business' ? 'business' : 'personal';
}

function listingMovedFromPersonalFromRow(listing: any): boolean {
  const raw = listingRowValue(listing, 'movedFromPersonal');
  return raw === true || raw === 1 || raw === '1' || raw === 't' || raw === 'true';
}

// SQLite може повертати COUNT як number, bigint або string
function normalizeFavoritesCount(value: number | bigint | string | undefined): number {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string') return parseInt(value, 10) || 0;
  return 0;
}

// Глобальна змінна для відстеження ініціалізації таблиці Favorite
let favoriteTableInitPromise: Promise<void> | null = null;

export async function GET(request: NextRequest) {
  try {
    // Відстежуємо активність користувача (не блокуємо відповідь)
    void trackUserActivity(request);
    
    // Перевіряємо колонку currency (з кешуванням)
    const { ensureCurrencyColumn, ensureFavoriteTable, ensureListingApiRawColumns } = await import('@/lib/prisma');
    const currencyColumnExists = await ensureCurrencyColumn();
    await ensureListingApiRawColumns();
    // Перевіряємо та створюємо таблицю Favorite тільки один раз
    if (!favoriteTableInitPromise) {
      favoriteTableInitPromise = ensureFavoriteTable();
    }
    await favoriteTableInitPromise;

    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get('category');
    const subcategory = searchParams.get('subcategory');
    const isFree = searchParams.get('isFree') === 'true';
    // searchParams.get() автоматично декодує URL-encoded параметри в Next.js
    const search = searchParams.get('search')?.trim() || null;
    const userId = searchParams.get('userId');
    const viewerId = searchParams.get('viewerId'); // ID користувача, який переглядає профіль
    const sortBy = searchParams.get('sortBy') || 'newest';
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');
    // Міста для фільтра локації (каталог): передаються як cities=Berlin,Hamburg
    const citiesParam = searchParams.get('cities')?.trim() || '';
    const citiesRaw = citiesParam
      ? citiesParam.split(',').map(c => c.trim()).filter(Boolean)
      : [];
    const cities = citiesRaw.map(c => normalizeCityInput(c));
    const minPrice = parseOptionalInt(searchParams.get('minPrice'));
    const maxPrice = parseOptionalInt(searchParams.get('maxPrice'));
    const conditionFilter = parseConditionParam(searchParams.get('condition'));
    const currencyRaw = searchParams.get('currency')?.trim().toUpperCase() || null;
    const currencyFilter =
      currencyRaw && ['EUR', 'USD', 'UAH'].includes(currencyRaw) ? currencyRaw : null;

    // Raw SQL only (Prisma where/orderBy path removed — unused and case-sensitive on PG)
    let listings: any[] = [];
    let total = 0;

    if (userId) {
      if (!normalizeTelegramIdForDb(userId)) {
        return NextResponse.json({
          listings: [],
          total: 0,
          limit,
          offset,
        });
      }

      try {
        const { ensureBusinessProfileConsistencyByTelegramId } = await import(
          '@/lib/business/businessProfileConsistency'
        );
        await ensureBusinessProfileConsistencyByTelegramId(userId);
      } catch (consistencyErr) {
        console.error('[listings GET] business consistency', consistencyErr);
      }

      // Визначаємо, чи це власний профіль (viewerId === userId)
      const isOwnProfile =
        Boolean(viewerId) &&
        normalizeTelegramIdForDb(viewerId) === normalizeTelegramIdForDb(userId);
      
      // Отримуємо параметри фільтрації
      const status = searchParams.get('status');
      const categoryFilter = searchParams.get('category');
      const profileTypeFilter = searchParams.get('profileType');
      
      // Для користувача використовуємо raw query з даними про продавця
      // Якщо це не власний профіль, виключаємо продані оголошення
      let whereClause = "WHERE CAST(u.telegramId AS TEXT) = ?";
      const queryParams: any[] = [normalizeTelegramIdForDb(userId)];
      
      if (!isOwnProfile) {
        // Public seller profiles: only live ads (no pending/moderation leaks).
        whereClause += ` AND l.status = 'active' AND (l.expiresAt IS NULL OR ${sqlDatetimeCompare('l.expiresAt')})`;
      } else if (status && status !== 'all') {
        // Owner cabinet filters
        if (status === 'deactivated') {
          whereClause += " AND (l.status = 'deactivated' OR l.status = 'hidden' OR l.status = 'expired')";
        } else if (status === 'inactive') {
          whereClause +=
            " AND l.status IN ('deactivated', 'hidden', 'expired', 'sold', 'rejected')";
        } else if (status === 'hidden') {
          whereClause += " AND (l.status = 'deactivated' OR l.status = 'hidden' OR l.status = 'expired')";
        } else if (status === 'pending_moderation') {
          whereClause +=
            " AND (l.status = 'pending_moderation' OR l.status = 'pending' OR l.moderationStatus = 'pending')";
        } else {
          whereClause += " AND l.status = ?";
          queryParams.push(status);
        }
      }
      // Додаємо фільтр за категорією, якщо він вказаний
      if (categoryFilter && categoryFilter !== 'all') {
        whereClause += " AND l.category = ?";
        queryParams.push(categoryFilter);
      }
      if (profileTypeFilter && (profileTypeFilter === 'personal' || profileTypeFilter === 'business')) {
        whereClause += " AND COALESCE(l.profileType, 'personal') = ?";
        queryParams.push(profileTypeFilter);
      }
      
      const query = `SELECT 
          l.id,
          l.userId,
          l.title,
          l.description,
          l.price,
          l.previousPrice,
          l.priceChangedAt,
          ${currencyColumnExists ? 'l.currency,' : 'NULL as currency,'}
          l.isFree,
          l.category,
          l.subcategory,
          l.condition,
          l.location,
          l.views,
          l.status,
          l.moderationStatus,
          l.rejectionReason,
          l.promotionType,
          l.promotionEnds,
          l.expiresAt,
          ${sqlListingAutoRenewSelect('l')},
          l.images,
          l.optimizedImages,
          l.tags,
          l.createdAt,
          l.publishedAt,
          COALESCE(l.profileType, 'personal') as profileType,
          l.movedFromPersonal,
          u.username as sellerUsername,
          u.firstName as sellerFirstName,
          u.lastName as sellerLastName,
          u.avatar as sellerAvatar,
          u.phone as sellerPhone,
          CAST(u.telegramId AS TEXT) as sellerTelegramId,
          ${LISTING_FAVORITES_COUNT_SQL} as favoritesCount
        FROM Listing l
        JOIN User u ON l.userId = u.id
        ${whereClause}
        ORDER BY 
          CASE 
            WHEN l.status = 'active' THEN 1
            WHEN l.status = 'pending_moderation' THEN 2
            WHEN l.status = 'sold' THEN 3
            WHEN l.status = 'expired' THEN 4
            WHEN l.status = 'rejected' THEN 5
            WHEN l.status = 'deactivated' THEN 6
            WHEN l.status = 'hidden' THEN 7
            ELSE 8
          END,
          l.createdAt DESC
        LIMIT ? OFFSET ?`;
      
      queryParams.push(limit, offset);
      
      // Безпечно виконуємо запит з обробкою помилок
      let userListings: any[] = [];
      try {
        userListings = await prisma.$queryRawUnsafe(
          query,
          ...queryParams
        ) as Array<{
        id: number;
        userId: number;
        title: string;
        description: string;
        price: string;
        currency: string | null;
        isFree: number;
        category: string;
        subcategory: string | null;
        condition: string | null;
        location: string;
        views: number;
        status: string;
        images: string;
        tags: string | null;
        createdAt: string;
        sellerUsername: string | null;
        sellerFirstName: string | null;
        sellerLastName: string | null;
        sellerAvatar: string | null;
        sellerPhone: string | null;
        sellerTelegramId: number;
        favoritesCount?: number;
      }>;
      } catch (error: any) {
        const msg = String(error?.message || '');
        const favBroken =
          msg.includes('no such table: Favorite') ||
          (msg.includes('Favorite') && !msg.toLowerCase().includes('favoriteboost'));
        const arBroken =
          msg.includes('autoRenew') ||
          msg.includes('COALESCE types boolean') ||
          msg.includes('DatatypeMismatch');
        const movedBroken =
          msg.toLowerCase().includes('movedfrompersonal') ||
          msg.includes('movedFromPersonal');
        if (!favBroken && !arBroken && !movedBroken) {
          throw error;
        }
        let queryFallback = query;
        if (favBroken) {
          queryFallback = queryFallback.replace(`, ${LISTING_FAVORITES_COUNT_SQL} as favoritesCount`, '');
        }
        if (arBroken) {
          const autoRenewFrag = sqlListingAutoRenewSelect('l');
          queryFallback = queryFallback.replace(`, ${autoRenewFrag}`, '');
        }
        if (movedBroken) {
          queryFallback = queryFallback.replace(/\s*l\.movedFromPersonal,/, '');
        }
        userListings = await prisma.$queryRawUnsafe(queryFallback, ...queryParams) as any[];
        userListings = userListings.map((listing: any) => ({
          ...listing,
          ...(favBroken ? { favoritesCount: 0 } : {}),
          ...(arBroken ? { autoRenew: listing.autoRenew ?? 0 } : {}),
        }));
      }

      const countQuery = `SELECT COUNT(*) as count
        FROM Listing l
        JOIN User u ON l.userId = u.id
        ${whereClause}`;
      
      // Для count query потрібні тільки параметри без limit та offset
      const countParams = queryParams.slice(0, -2);
      const totalCount = await prisma.$queryRawUnsafe(
        countQuery,
        ...countParams
      ) as Array<{ count: bigint }>;

      // Оголошення з минулим expiresAt: автопродовження → +30 днів, platform → sold, user → expired
      const now = Date.now();
      const soldIdSet = new Set<number>();
      const dueListings = userListings.filter((listing: any) => {
        const s = listing.status ?? 'active';
        if (s !== 'active' || !listing.expiresAt) return false;
        const expTime = new Date(listing.expiresAt).getTime();
        return !Number.isNaN(expTime) && expTime <= now;
      });
      if (dueListings.length > 0) {
        try {
          const dueIds = dueListings.map((listing: any) => listing.id);
          const parserRows = (await prisma.$queryRawUnsafe(
            `SELECT l.id,
                    CAST(u.telegramId AS TEXT) as telegramId,
                    u.username,
                    EXISTS(SELECT 1 FROM parsed_items pi WHERE pi.marketplace_listing_id = l.id) as fromParser
             FROM Listing l
             JOIN User u ON u.id = l.userId
             WHERE l.id IN (${dueIds.map(() => '?').join(',')})`,
            ...dueIds
          )) as Array<{
            id: number;
            telegramId: number | null;
            username: string | null;
            fromParser: number;
          }>;
          const parserBotIds = new Set(
            [
              process.env.PARSER_BOT_TELEGRAM_ID,
              process.env.PARSER_SERVICES_BOT_TELEGRAM_ID,
              process.env.PARSER_FALLBACK_BOT_TELEGRAM_ID,
              '8590825131',
            ]
              .map((v) => parseInt(String(v || ''), 10))
              .filter((n) => n > 0)
          );
          const parserMeta = new Map(parserRows.map((row) => [row.id, row]));
          const soldIds: number[] = [];
          const renewListings: any[] = [];
          const userExpiredIds: number[] = [];
          for (const listing of dueListings) {
            const row = parserMeta.get(listing.id);
            const isParser =
              Number(row?.fromParser) === 1 ||
              (row?.telegramId != null && parserBotIds.has(Number(row.telegramId))) ||
              ['parser_bot', 'tradeground_seller', 'tradeground_seller2'].includes(
                (row?.username || '').toLowerCase()
              );
            const autoRenewOn =
              listing.autoRenew === true || Number(listing.autoRenew) === 1;
            if (isParser) soldIds.push(listing.id);
            else if (autoRenewOn) renewListings.push(listing);
            else userExpiredIds.push(listing.id);
          }
          for (const id of soldIds) soldIdSet.add(id);
          if (renewListings.length) {
            const newExpires = new Date();
            newExpires.setDate(newExpires.getDate() + 30);
            const newExpiresIso = newExpires.toISOString();
            await prisma.$executeRawUnsafe(
              `UPDATE Listing SET expiresAt = ?, updatedAt = datetime('now') WHERE id IN (${renewListings.map(() => '?').join(',')})`,
              newExpiresIso,
              ...renewListings.map((listing) => listing.id)
            );
            for (const listing of renewListings) {
              listing.expiresAt = newExpiresIso;
            }
            await Promise.allSettled(
              renewListings.map(async (listing) => {
                if (!listing.sellerTelegramId) return;
                await sendListingAutoRenewedNotification(
                  listing.sellerTelegramId,
                  listing.title,
                  listing.id,
                  newExpires
                );
              })
            );
          }
          if (soldIds.length) {
            await executeInClause(
              `UPDATE Listing SET status = 'sold', updatedAt = datetime('now') WHERE id IN (?)`,
              soldIds
            );
          }
          if (userExpiredIds.length) {
            await executeInClause(
              `UPDATE Listing SET status = 'expired', updatedAt = datetime('now') WHERE id IN (?)`,
              userExpiredIds
            );
            const expiredIdSet = new Set(userExpiredIds);
            const expiredDue = dueListings.filter((listing: any) => expiredIdSet.has(listing.id));
            const businessUserIds = [
              ...new Set(
                expiredDue
                  .filter(
                    (listing: any) =>
                      String(listing.profileType || listing.profiletype || '') === 'business'
                  )
                  .map((listing: any) => Number(listing.userId))
                  .filter((id: number) => Number.isFinite(id) && id > 0)
              ),
            ];
            const businessNameByUserId = new Map<number, string>();
            if (businessUserIds.length) {
              const profiles = (await prisma.$queryRawUnsafe(
                `SELECT userId, businessName FROM BusinessProfile WHERE userId IN (${businessUserIds
                  .map(() => '?')
                  .join(',')})`,
                ...businessUserIds
              )) as Array<{ userId: number; businessName: string | null }>;
              for (const profile of profiles) {
                const name = String(profile.businessName || '').trim();
                if (name) businessNameByUserId.set(Number(profile.userId), name);
              }
            }
            await Promise.allSettled(
              expiredDue.map(async (listing: any) => {
                if (!listing.sellerTelegramId) return;
                const profileType =
                  String(listing.profileType || listing.profiletype || '') === 'business'
                    ? 'business'
                    : 'personal';
                await sendListingExpiredNotification(
                  listing.sellerTelegramId,
                  listing.title,
                  listing.id,
                  {
                    profileType,
                    businessName: businessNameByUserId.get(Number(listing.userId)) || null,
                  }
                );
              })
            );
          }
        } catch (e) {
          console.error('[Listings API] Error updating expired listings:', e);
        }
      }

      // Форматуємо дані для профілю користувача
      listings = userListings.map((listing: any) => {
        const rawImages = parseJsonArrayField(listing.images);
        const images = resolveStoredListingImages(rawImages);
        const tags = parseJsonArrayField(listing.tags);
        const timeFields = listingTimeFieldsForApi(listing);
        let status = listing.status ?? 'active';
        if (status === 'active' && listing.expiresAt) {
          try {
            const expTime = new Date(listing.expiresAt).getTime();
            if (!Number.isNaN(expTime) && expTime <= now) {
              status = soldIdSet.has(listing.id) ? 'sold' : 'expired';
            }
          } catch (_) {}
        }
        return {
          id: listing.id,
          title: listing.title,
          price: listing.isFree ? 'Free' : listing.price,
          previousPrice: listing.previousPrice || null,
          priceChangedAt: listing.priceChangedAt
            ? parseDbDate(listing.priceChangedAt)?.toISOString() ?? listing.priceChangedAt
            : null,
          currency: (listing.currency as 'UAH' | 'EUR' | 'USD' | undefined) || undefined,
          image: images[0] || '',
          images: images,
          seller: {
            name: listing.sellerFirstName 
              ? `${listing.sellerFirstName} ${listing.sellerLastName || ''}`.trim()
              : listing.sellerUsername || 'Користувач',
            avatar: listing.sellerAvatar || '👤',
            phone: listing.sellerPhone || '',
            telegramId: listing.sellerTelegramId?.toString() || '',
            username: listing.sellerUsername || null,
          },
          category: listing.category,
          subcategory: listing.subcategory,
          description: listing.description,
          location: listing.location,
          views: listing.views || 0,
          posted: timeFields.posted,
          publishedAt: timeFields.publishedAt,
          createdAt: timeFields.createdAt,
          condition: normalizeCondition(listing.condition),
          tags: tags,
          isFree: listing.isFree === 1 || listing.isFree === true,
          status,
          moderationStatus: listing.moderationStatus || null,
          rejectionReason: listing.rejectionReason || null,
          promotionType: listing.promotionType || null,
          promotionEnds: listing.promotionEnds || null,
          expiresAt: listing.expiresAt || null,
          autoRenew:
            (listing as any).autoRenew === true || Number((listing as any).autoRenew) === 1,
          favoritesCount: normalizeFavoritesCount(listing.favoritesCount),
          profileType: listingProfileTypeFromRow(listing),
          movedFromPersonal: listingMovedFromPersonalFromRow(listing),
        };
      });
      total = Number(totalCount[0]?.count || 0);
    } else {
      const isServerCacheable = !search && cities.length === 0 && offset === 0;
      const serverCacheKey = isServerCacheable
        ? buildBazaarCatalogCacheKey({
            category,
            subcategory,
            isFree,
            cities,
            search,
            sortBy,
            limit,
            offset,
            minPrice,
            maxPrice,
            condition: conditionFilter,
            currency: currencyFilter,
          })
        : null;

      if (serverCacheKey) {
        const cachedPayload = getBazaarCatalogServerCache(serverCacheKey);
        if (cachedPayload) {
          const cachedResponse = NextResponse.json(cachedPayload);
          cachedResponse.headers.set(
            'Cache-Control',
            'public, s-maxage=30, stale-while-revalidate=60'
          );
          return cachedResponse;
        }
      }

      // Для загальних запитів використовуємо raw query для обходу проблем з Prisma та SQLite
      let whereClause = "WHERE l.status = 'active'";
      const params: any[] = [];
      whereClause = appendCatalogFiltersToWhere(whereClause, params, {
        category,
        subcategory,
        isFree,
        cities,
        search,
        sortBy,
        minPrice,
        maxPrice,
        condition: conditionFilter,
        currency: currencyFilter,
        currencyColumnExists,
      });
      
      if (search) {
        whereClause = appendListingTextSearch(whereClause, params, search, 'l');
      }
      
      // Фільтруємо тільки активні оголошення (не закінчені)
      whereClause += ` AND (l.expiresAt IS NULL OR ${sqlDatetimeCompare('l.expiresAt')})`;
      
      
      // Правильне сортування з урахуванням реклами
      // VIP - завжди в топі (приоритет 1)
      // TOP категории - в топі тільки в своїй категорії (приоритет 2), на головній як звичайне (приоритет 4)
      // Выделение цветом - завжди як звичайне (приоритет 4), тільки візуально відрізняється
      // Перевіряємо, чи є фільтр по категорії для визначення приоритету TOP
      const hasCategoryFilter = !!(category || subcategory);
      let orderByClause = `ORDER BY 
        CASE 
          WHEN (l.promotionType = 'vip' OR l.promotionType ${sqlLikeOp()} '%vip%') AND l.promotionEnds IS NOT NULL AND ${sqlDatetimeCompare('l.promotionEnds')} THEN 1
          ${hasCategoryFilter 
            ? `WHEN (l.promotionType = 'top_category' OR l.promotionType ${sqlLikeOp()} '%top_category%') AND l.promotionEnds IS NOT NULL AND ${sqlDatetimeCompare('l.promotionEnds')} THEN 2`
            : `WHEN (l.promotionType = 'top_category' OR l.promotionType ${sqlLikeOp()} '%top_category%') AND l.promotionEnds IS NOT NULL AND ${sqlDatetimeCompare('l.promotionEnds')} THEN 4`
          }
          ELSE 4
        END,`;
      
      switch (sortBy) {
        case 'newest':
          orderByClause += " l.createdAt DESC";
          break;
        case 'price_low':
          orderByClause += " l.isFree DESC, l.createdAt DESC";
          break;
        case 'price_high':
          orderByClause += " l.isFree ASC, l.createdAt DESC";
          break;
        case 'popular':
          orderByClause += " l.views DESC, l.createdAt DESC";
          break;
        default:
          orderByClause += " l.createdAt DESC";
      }
      
      const searchFetchLimit = search ? Math.min(Math.max(limit * 4, limit + 40), 120) : limit;

      const listingsQuery = `
             SELECT 
               l.id,
               l.userId,
               l.title,
               l.description,
               l.price,
               l.previousPrice,
               l.priceChangedAt,
               ${currencyColumnExists ? 'l.currency,' : 'NULL as currency,'}
               l.isFree,
               l.category,
               l.subcategory,
               l.condition,
               l.location,
               l.views,
               l.status,
               l.promotionType,
               l.promotionEnds,
               l.images,
               l.optimizedImages,
               l.createdAt,
               l.publishedAt,
               u.username as sellerUsername,
               u.firstName as sellerFirstName,
               u.lastName as sellerLastName,
               u.avatar as sellerAvatar,
               CAST(u.telegramId AS TEXT) as sellerTelegramId,
               ${LISTING_FAVORITES_COUNT_FROM_JOIN_SQL} as favoritesCount
             FROM Listing l
             JOIN User u ON l.userId = u.id
             ${LISTING_FAVORITES_JOIN_SQL}
             ${whereClause}
             ${orderByClause}
             LIMIT ? OFFSET ?
           `;
      
      const countQuery = `
        SELECT COUNT(*) as count
        FROM Listing l
        JOIN User u ON l.userId = u.id
        ${whereClause}
      `;
      
      // Безпечно виконуємо запит з обробкою помилок
      let listingsData: any[] = [];
      let totalCountData: Array<{ count: bigint }> = [];
      
      try {
        // Формуємо масив параметрів для основного запиту
        const listingsParams = [...params, searchFetchLimit, offset];
        const countParams = [...params];
        
        const [data, count] = await Promise.all([
          prisma.$queryRawUnsafe(
            listingsQuery,
            ...listingsParams
          ) as any,
          prisma.$queryRawUnsafe(
            countQuery,
            ...countParams
          ) as Promise<Array<{ count: bigint }>>
        ]);
        
        listingsData = data;
        totalCountData = count;
      } catch (error: any) {
        const msg = String(error?.message || '');
        const favBroken =
          msg.includes('no such table: Favorite') ||
          (msg.includes('Favorite') && !msg.toLowerCase().includes('favoriteboost'));
        const arBroken =
          msg.includes('autoRenew') ||
          msg.includes('COALESCE types boolean') ||
          msg.includes('DatatypeMismatch');
        if (!favBroken && !arBroken) {
          throw error;
        }
        let queryFallback = listingsQuery;
        if (favBroken) {
          queryFallback = queryFallback
            .replace(`, ${LISTING_FAVORITES_COUNT_FROM_JOIN_SQL} as favoritesCount`, '')
            .replace(LISTING_FAVORITES_JOIN_SQL, '');
        }
        if (arBroken) {
          const autoRenewFrag = sqlListingAutoRenewSelect('l');
          queryFallback = queryFallback.replace(`, ${autoRenewFrag}`, '');
        }
        const [data, count] = await Promise.all([
          prisma.$queryRawUnsafe(queryFallback, ...params, searchFetchLimit, offset) as any,
          prisma.$queryRawUnsafe(countQuery, ...params) as Promise<Array<{ count: bigint }>>,
        ]);
        listingsData = data.map((listing: any) => ({
          ...listing,
          ...(favBroken ? { favoritesCount: 0 } : {}),
          ...(arBroken ? { autoRenew: listing.autoRenew ?? 0 } : {}),
        }));
        totalCountData = count;
      }

      listings = listingsData;
      total = Number(totalCountData[0]?.count || 0);

      // Прибираємо false-positive по @ніку автора в описі (👤 Автор: @bmw)
      if (search) {
        const before = listings.length;
        listings = listings.filter((listing: any) =>
          listingMatchesSearchQuery(listing, search)
        );
        if (before > listings.length) {
          total = Math.max(0, total - (before - listings.length));
        }
        listings = listings.slice(0, limit);
      }
    }

    // Сортуємо по ціні вручну (якщо потрібно) - тільки для загальних запитів
    let sortedListings = listings;
    if (!userId && (sortBy === 'price_low' || sortBy === 'price_high')) {
      sortedListings = listings.sort((a: any, b: any) => {
        // Безкоштовні завжди перші при сортуванні від дешевих
        if (sortBy === 'price_low') {
          if (a.isFree && !b.isFree) return -1;
          if (!a.isFree && b.isFree) return 1;
        } else {
          if (a.isFree && !b.isFree) return 1;
          if (!a.isFree && b.isFree) return -1;
        }

        // Парсимо ціну
        const priceA = parseFloat(String(a?.price ?? '').replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
        const priceB = parseFloat(String(b?.price ?? '').replace(/[^\d.,]/g, '').replace(',', '.')) || 0;

        return sortBy === 'price_low' ? priceA - priceB : priceB - priceA;
      });
    }

    // Обмежуємо результат (тільки для загальних запитів)
    if (!userId) {
      sortedListings = sortedListings.slice(0, limit);
    }

    // Форматуємо дані для фронтенду
    const formattedListings = sortedListings.map((listing: any) => {
      // Обробляємо різні формати даних (з Prisma або raw query)
      const originalImages = parseJsonArrayField(listing.images);
      const optimizedImages = listing.optimizedImages ? parseJsonArrayField(listing.optimizedImages) : [];
      const sourceImages = optimizedImages.length > 0 ? optimizedImages : originalImages;
      const images = resolveStoredListingImages(sourceImages);
      const tags = parseJsonArrayField(listing.tags);
      const timeFields = listingTimeFieldsForApi(listing);

      // Отримуємо дані користувача
      let sellerName = 'Користувач';
      let sellerAvatar = '👤';
      let sellerTelegramId = '';
      let sellerUsername: string | null = null;
      let sellerPhone: string | null = null;

      if (listing.user) {
        // Дані з Prisma include (не використовується для SQLite)
        sellerName = listing.user.firstName 
          ? `${listing.user.firstName} ${listing.user.lastName || ''}`.trim()
          : listing.user.username || 'Користувач';
        sellerAvatar = listing.user.avatar || '👤';
        sellerTelegramId = listing.user.telegramId?.toString() || '';
        sellerUsername = listing.user.username || null;
        sellerPhone = (listing.user as any).phone || null;
      } else if ((listing as any).sellerFirstName || (listing as any).sellerUsername) {
        // Дані з raw query (використовується для всіх запитів)
        const rawListing = listing as any;
        sellerName = rawListing.sellerFirstName 
          ? `${rawListing.sellerFirstName} ${rawListing.sellerLastName || ''}`.trim()
          : rawListing.sellerUsername || 'Користувач';
        sellerAvatar = rawListing.sellerAvatar || '👤';
        sellerTelegramId = rawListing.sellerTelegramId?.toString() || '';
        sellerUsername = rawListing.sellerUsername || null;
        sellerPhone = rawListing.sellerPhone || null;
        sellerPhone = rawListing.sellerPhone || null;
      }

             return {
               id: listing.id,
               title: listing.title,
               price: listing.isFree ? 'Free' : listing.price,
               previousPrice: (listing as any).previousPrice || null,
               priceChangedAt: (listing as any).priceChangedAt
                 ? parseDbDate((listing as any).priceChangedAt)?.toISOString() ??
                   (listing as any).priceChangedAt
                 : null,
               currency: (listing.currency as 'UAH' | 'EUR' | 'USD' | undefined) || undefined,
               image: images[0] || '',
               // Каталог: лише перший thumb; повний масив — для профілю (userId)
               images: userId ? images : images[0] ? [images[0]] : [],
               seller: {
                 name: sellerName,
                 avatar: sellerAvatar,
                 phone: sellerPhone || '',
                 telegramId: sellerTelegramId,
                 username: sellerUsername,
               },
               category: listing.category,
               subcategory: listing.subcategory,
               description: listing.description ?? '',
               location: listing.location,
               views: listing.views || 0,
               posted: timeFields.posted,
               publishedAt: timeFields.publishedAt,
               createdAt: timeFields.createdAt,
               condition: normalizeCondition(listing.condition),
               tags: userId ? tags : [],
               isFree: listing.isFree === 1 || listing.isFree === true,
               status: listing.status ?? 'active',
               moderationStatus: listing.moderationStatus || null,
               rejectionReason: listing.rejectionReason || null,
               promotionType: listing.promotionType || null,
               promotionEnds: listing.promotionEnds || null,
               expiresAt: listing.expiresAt || null,
               autoRenew:
                 (listing as any).autoRenew === true || Number((listing as any).autoRenew) === 1,
               favoritesCount: normalizeFavoritesCount((listing as any).favoritesCount),
               profileType: listingProfileTypeFromRow(listing),
               movedFromPersonal: listingMovedFromPersonalFromRow(listing),
             };
    });

    // In-memory cache: first page без search/cities (включно з category/isFree/sort)
    const isCacheableCatalog =
      !userId && !search && cities.length === 0 && offset === 0;

    const response = NextResponse.json({
      listings: formattedListings,
      total,
      limit,
      offset,
    });

    if (isCacheableCatalog) {
      response.headers.set('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
      setBazaarCatalogServerCache(
        buildBazaarCatalogCacheKey({
          category,
          subcategory,
          isFree,
          cities,
          search,
          sortBy,
          limit,
          offset,
          minPrice,
          maxPrice,
          condition: conditionFilter,
          currency: currencyFilter,
        }),
        {
          listings: formattedListings,
          total,
          limit,
          offset,
        }
      );
    } else {
      response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      response.headers.set('Pragma', 'no-cache');
      response.headers.set('Expires', '0');
      response.headers.set('Surrogate-Control', 'no-store');
    }
    
    return response;
  } catch (error) {
    console.error('Error fetching listings:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error('Error details:', { errorMessage, errorStack });
    return NextResponse.json(
      { 
        error: 'Failed to fetch listings',
        details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
      },
      { status: 500 }
    );
  }
}
