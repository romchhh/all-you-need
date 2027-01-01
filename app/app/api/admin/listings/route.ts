import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { executeWithRetry, ensureCurrencyColumn } from '@/lib/prisma';
import { requireAdminAuth } from '@/utils/adminAuth';
import { sqlLikeOp } from '@/lib/dbSql';
import { sqlLikeContainsPattern } from '@/lib/listings/searchVariants';
import { PARSER_LISTING_SQL, USER_LISTING_SQL } from '@/lib/admin/listingOrigin';

type ListingSource = 'website' | 'mini_app' | 'telegram' | 'marketplace' | 'parser';

function normalizeSource(raw: string | null): ListingSource {
  if (raw === 'website' || raw === 'web') return 'website';
  if (raw === 'mini_app' || raw === 'miniapp') return 'mini_app';
  if (raw === 'telegram') return 'telegram';
  if (raw === 'parser') return 'parser';
  // legacy default: user marketplace listings (web + mini_app), without parser
  return 'marketplace';
}

function parseImages(raw: unknown): string[] {
  try {
    if (typeof raw === 'string' && raw.trim()) return JSON.parse(raw);
    if (Array.isArray(raw)) return raw as string[];
  } catch {
    /* ignore */
  }
  return [];
}

function parseTags(raw: unknown): string[] {
  try {
    if (typeof raw === 'string' && raw.trim()) return JSON.parse(raw);
    if (Array.isArray(raw)) return raw as string[];
  } catch {
    /* ignore */
  }
  return [];
}

export async function GET(request: NextRequest) {
  try {
    await requireAdminAuth();

    const searchParams = request.nextUrl.searchParams;
    const source = normalizeSource(searchParams.get('source'));
    const status = searchParams.get('status');
    const dateFrom = searchParams.get('dateFrom');
    const dateToRaw = searchParams.get('dateTo');
    const dateTo = dateToRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateToRaw)
      ? `${dateToRaw}T23:59:59.999Z`
      : dateToRaw;
    const search = searchParams.get('search');
    const category = searchParams.get('category');
    const userIdRaw = searchParams.get('userId');
    const userId = userIdRaw ? parseInt(userIdRaw, 10) : NaN;
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const currencyColumnExists = await ensureCurrencyColumn();
    const likeOp = sqlLikeOp();

    // ——— Telegram bot native listings (TelegramListing) ———
    if (source === 'telegram') {
      let whereClause = 'WHERE 1=1';
      const params: unknown[] = [];

      if (status && status !== 'all') {
        whereClause += ' AND tl.status = ?';
        params.push(status);
      }
      if (dateFrom) {
        whereClause += ' AND tl.createdAt >= ?';
        params.push(new Date(dateFrom).toISOString());
      }
      if (dateTo) {
        whereClause += ' AND tl.createdAt <= ?';
        params.push(new Date(dateTo).toISOString());
      }
      if (category && category !== 'all') {
        whereClause += ' AND tl.category = ?';
        params.push(category);
      }
      if (Number.isFinite(userId) && userId > 0) {
        whereClause += ' AND tl.userId = ?';
        params.push(userId);
      }
      if (search) {
        const pattern = sqlLikeContainsPattern(search);
        whereClause += ` AND (tl.title ${likeOp} ? OR tl.description ${likeOp} ? OR COALESCE(tl.location, '') ${likeOp} ?)`;
        params.push(pattern, pattern, pattern);
      }

      const listQuery = `
        SELECT
          tl.id, tl.userId, tl.title, tl.description, tl.price, tl.currency,
          tl.category, tl.subcategory, tl.condition, tl.location,
          tl.status, tl.images, tl.createdAt, tl.updatedAt, tl.publishedAt,
          u.username as sellerUsername,
          u.firstName as sellerFirstName,
          u.lastName as sellerLastName,
          u.avatar as sellerAvatar,
          CAST(u.telegramId AS TEXT) as sellerTelegramId
        FROM TelegramListing tl
        JOIN "User" u ON tl.userId = u.id
        ${whereClause}
        ORDER BY tl.createdAt DESC
        LIMIT ? OFFSET ?
      `;
      const countQuery = `
        SELECT COUNT(*) as count
        FROM TelegramListing tl
        ${whereClause}
      `;

      const [rows, countData] = await Promise.all([
        executeWithRetry(() =>
          prisma.$queryRawUnsafe(listQuery, ...params, limit, offset) as Promise<any[]>
        ).catch((err) => {
          console.error('[Admin Listings] telegram fetch error:', err);
          return [] as any[];
        }),
        executeWithRetry(() =>
          prisma.$queryRawUnsafe(countQuery, ...params) as Promise<Array<{ count: bigint }>>
        ).catch(() => [{ count: BigInt(0) }]),
      ]);

      const listings = rows.map((listing: any) => ({
        id: Number(listing.id),
        userId: Number(listing.userId),
        title: listing.title || '',
        description: listing.description || '',
        price: String(listing.price || '0'),
        currency: listing.currency || null,
        isFree: false,
        category: listing.category || '',
        subcategory: listing.subcategory || null,
        condition: listing.condition || null,
        location: listing.location || '',
        views: 0,
        status: listing.status || 'pending',
        images: parseImages(listing.images),
        tags: [] as string[],
        createdAt: listing.createdAt,
        updatedAt: listing.updatedAt,
        publishedAt: listing.publishedAt || null,
        source: 'telegram' as const,
        createdVia: 'telegram_bot',
        seller: {
          id: Number(listing.userId),
          username: listing.sellerUsername || null,
          firstName: listing.sellerFirstName || null,
          lastName: listing.sellerLastName || null,
          avatar: listing.sellerAvatar || null,
          telegramId: listing.sellerTelegramId?.toString() || '',
        },
        favoritesCount: 0,
      }));

      return NextResponse.json({
        listings,
        total: Number(countData[0]?.count || 0),
        limit,
        offset,
        source,
      });
    }

    // ——— Marketplace Listing table (website / mini_app / all) ———
    let whereClause = 'WHERE 1=1';
    const params: unknown[] = [];

    if (source === 'parser') {
      whereClause += ` AND ${PARSER_LISTING_SQL}`;
    } else if (source === 'website') {
      whereClause += ` AND COALESCE(l.createdVia, 'mini_app') = 'web' AND ${USER_LISTING_SQL}`;
    } else if (source === 'mini_app') {
      whereClause += ` AND COALESCE(l.createdVia, 'mini_app') <> 'web' AND ${USER_LISTING_SQL}`;
    } else {
      whereClause += ` AND ${USER_LISTING_SQL}`;
    }

    if (status && status !== 'all') {
      whereClause += ' AND l.status = ?';
      params.push(status);
    }
    if (dateFrom) {
      whereClause += ' AND l.createdAt >= ?';
      params.push(new Date(dateFrom).toISOString());
    }
    if (dateTo) {
      whereClause += ' AND l.createdAt <= ?';
      params.push(new Date(dateTo).toISOString());
    }
    if (category && category !== 'all') {
      whereClause += ' AND l.category = ?';
      params.push(category);
    }
    if (Number.isFinite(userId) && userId > 0) {
      whereClause += ' AND l.userId = ?';
      params.push(userId);
    }
    if (search) {
      const pattern = sqlLikeContainsPattern(search);
      whereClause += ` AND (l.title ${likeOp} ? OR l.description ${likeOp} ? OR l.location ${likeOp} ?)`;
      params.push(pattern, pattern, pattern);
    }

    const marketplaceQuery = `
      SELECT
        l.id,
        l.userId,
        l.title,
        l.description,
        l.price,
        ${currencyColumnExists ? 'l.currency,' : 'NULL as currency,'}
        l.isFree,
        l.category,
        l.subcategory,
        l.condition,
        l.location,
        l.views,
        l.status,
        l.images,
        l.tags,
        l.createdAt,
        l.updatedAt,
        l.publishedAt,
        COALESCE(l.createdVia, 'mini_app') as createdVia,
        CASE WHEN ${PARSER_LISTING_SQL} THEN 1 ELSE 0 END as fromParser,
        u.username as sellerUsername,
        u.firstName as sellerFirstName,
        u.lastName as sellerLastName,
        u.avatar as sellerAvatar,
        CAST(u.telegramId AS TEXT) as sellerTelegramId,
        COALESCE((SELECT COUNT(*) FROM Favorite WHERE listingId = l.id), 0) as favoritesCount
      FROM Listing l
      JOIN "User" u ON l.userId = u.id
      ${whereClause}
      ORDER BY l.createdAt DESC
      LIMIT ? OFFSET ?
    `;

    const marketplaceCountQuery = `
      SELECT COUNT(*) as count
      FROM Listing l
      ${whereClause}
    `;

    let marketplaceListings: any[] = [];
    let marketplaceCountData: Array<{ count: bigint }> = [{ count: BigInt(0) }];

    try {
      marketplaceListings = await executeWithRetry(() =>
        prisma.$queryRawUnsafe(marketplaceQuery, ...params, limit, offset) as Promise<any[]>
      );
    } catch (error: any) {
      // Fallback if createdVia column not migrated yet
      if (String(error?.message || '').includes('createdVia') || String(error?.message || '').includes('parsed_items')) {
        const fallbackWhere = whereClause
          .replace(/ AND COALESCE\(l\.createdVia, 'mini_app'\) = 'web'/, ' AND 1=0')
          .replace(/ AND COALESCE\(l\.createdVia, 'mini_app'\) <> 'web'/, '')
          .split(` AND ${PARSER_LISTING_SQL}`)
          .join('')
          .split(` AND ${USER_LISTING_SQL}`)
          .join('');
        const fallbackQuery = marketplaceQuery
          .replace(/COALESCE\(l\.createdVia, 'mini_app'\) as createdVia,/, `'mini_app' as createdVia,`)
          .replace(/CASE WHEN [\s\S]*? END as fromParser,/, '0 as fromParser,')
          .replace(whereClause, fallbackWhere);
        const fallbackCount = marketplaceCountQuery.replace(whereClause, fallbackWhere);
        marketplaceListings = await executeWithRetry(() =>
          prisma.$queryRawUnsafe(fallbackQuery, ...params, limit, offset) as Promise<any[]>
        );
        marketplaceCountData = await executeWithRetry(() =>
          prisma.$queryRawUnsafe(fallbackCount, ...params) as Promise<Array<{ count: bigint }>>
        );
      } else {
        console.error('[Admin Listings] Error fetching marketplace listings:', error);
        throw error;
      }
    }

    if (marketplaceCountData[0]?.count === BigInt(0) && marketplaceListings.length >= 0) {
      try {
        marketplaceCountData = await executeWithRetry(() =>
          prisma.$queryRawUnsafe(marketplaceCountQuery, ...params) as Promise<Array<{ count: bigint }>>
        );
      } catch (error: any) {
        console.error('[Admin Listings] Error counting marketplace listings:', error);
      }
    }

    const formattedListings = marketplaceListings.map((listing: any) => {
      const createdVia = listing.createdVia || 'mini_app';
      return {
        id: Number(listing.id),
        userId: Number(listing.userId),
        title: listing.title || '',
        description: listing.description || '',
        price: String(listing.price || '0'),
        currency: listing.currency || null,
        isFree: listing.isFree === 1 || listing.isFree === true || listing.isFree === '1',
        category: listing.category || '',
        subcategory: listing.subcategory || null,
        condition: listing.condition || null,
        location: listing.location || '',
        views: Number(listing.views || 0),
        status: listing.status || 'pending',
        images: parseImages(listing.images),
        tags: parseTags(listing.tags),
        createdAt: listing.createdAt,
        updatedAt: listing.updatedAt,
        publishedAt: listing.publishedAt || null,
        source:
          Number(listing.fromParser) === 1 || listing.fromParser === true
            ? 'parser'
            : createdVia === 'web'
              ? 'website'
              : 'mini_app',
        createdVia,
        seller: {
          id: Number(listing.userId),
          username: listing.sellerUsername || null,
          firstName: listing.sellerFirstName || null,
          lastName: listing.sellerLastName || null,
          avatar: listing.sellerAvatar || null,
          telegramId: listing.sellerTelegramId?.toString() || '',
        },
        favoritesCount:
          typeof listing.favoritesCount === 'bigint'
            ? Number(listing.favoritesCount)
            : Number(listing.favoritesCount || 0),
      };
    });

    return NextResponse.json({
      listings: formattedListings,
      total: Number(marketplaceCountData[0]?.count || 0),
      limit,
      offset,
      source,
    });
  } catch (error: any) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Listings] Error fetching admin listings:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
    return NextResponse.json(
      {
        error: 'Failed to fetch listings',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdminAuth();

    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    const source = normalizeSource(searchParams.get('source'));

    if (!id) {
      return NextResponse.json({ error: 'Listing ID is required' }, { status: 400 });
    }

    const listingId = parseInt(id, 10);
    if (isNaN(listingId)) {
      return NextResponse.json({ error: 'Invalid listing ID' }, { status: 400 });
    }

    if (source === 'telegram') {
      await executeWithRetry(() =>
        prisma.$executeRawUnsafe(`DELETE FROM TelegramListing WHERE id = ?`, listingId)
      );
    } else {
      await executeWithRetry(() =>
        prisma.$executeRawUnsafe(`DELETE FROM Listing WHERE id = ?`, listingId)
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error deleting listing:', error);
    return NextResponse.json({ error: 'Failed to delete listing' }, { status: 500 });
  }
}
