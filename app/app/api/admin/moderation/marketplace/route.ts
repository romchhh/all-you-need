import { NextRequest, NextResponse } from 'next/server';
import { prisma, ensureListingApiRawColumns } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/utils/adminAuth';
import { getListingWithUser, approveListing, rejectListing } from '@/lib/moderation/moderationHelpers';
import { USER_LISTING_SQL } from '@/lib/admin/listingOrigin';

// Отримати оголошення з маркетплейсу на модерації
export async function GET(request: NextRequest) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureListingApiRawColumns();

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status') || 'pending';
    const via = (searchParams.get('via') || '').trim(); // web | mini_app | ''
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '50', 10) || 50));
    const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10) || 0);

    console.log('[Moderation API - Marketplace] Fetching listings with status:', status, 'via:', via);

    const viaClause =
      via === 'web'
        ? `AND COALESCE(l."createdVia", 'mini_app') = 'web'`
        : via === 'mini_app'
          ? `AND COALESCE(l."createdVia", 'mini_app') = 'mini_app'`
          : '';
    const originClause = `AND ${USER_LISTING_SQL}`;

    // Отримуємо оголошення з маркетплейсу через SQL запит (обхід проблеми з форматом дати expiresAt)
    const marketplaceQuery = `
      SELECT 
        l.id,
        l.userId,
        l.title,
        l.description,
        l.price,
        COALESCE(l.currency, 'EUR') as currency,
        l.category,
        l.location,
        l.images,
        l.createdAt,
        l.moderationStatus,
        COALESCE(l."createdVia", 'mini_app') as "createdVia",
        u.id as userId,
        CAST(u.telegramId AS TEXT) as telegramId,
        u.username,
        u.firstName,
        u.lastName,
        NULL as email
      FROM "Listing" l
      JOIN "User" u ON l."userId" = u.id
      WHERE (l."moderationStatus" = ? OR l.status = 'pending_moderation')
        ${viaClause}
        ${originClause}
      ORDER BY l."createdAt" DESC
      LIMIT ? OFFSET ?
    `;

    let marketplaceDbRaw: any[];
    try {
      marketplaceDbRaw = (await prisma.$queryRawUnsafe(
        marketplaceQuery,
        status,
        limit,
        offset
      )) as any[];
    } catch (err) {
      // Fallback when createdVia / email columns are missing on older DBs
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Moderation API - Marketplace] primary query failed, fallback:', msg);
      const fallbackVia =
        via === 'web'
          ? 'AND 1=0'
          : '';
      const fallbackOrigin = /parsed_items/i.test(msg) ? '' : originClause;
      marketplaceDbRaw = (await prisma.$queryRawUnsafe(
        `
      SELECT 
        l.id,
        l."userId" as userId,
        l.title,
        l.description,
        l.price,
        COALESCE(l.currency, 'EUR') as currency,
        l.category,
        l.location,
        l.images,
        l."createdAt" as createdAt,
        l."moderationStatus" as moderationStatus,
        'mini_app' as "createdVia",
        u.id as userId,
        CAST(u."telegramId" AS TEXT) as telegramId,
        u.username,
        u."firstName" as firstName,
        u."lastName" as lastName,
        NULL as email
      FROM "Listing" l
      JOIN "User" u ON l."userId" = u.id
      WHERE (l."moderationStatus" = ? OR l.status = 'pending_moderation')
        ${fallbackVia}
        ${fallbackOrigin}
      ORDER BY l."createdAt" DESC
      LIMIT ? OFFSET ?
        `,
        status,
        limit,
        offset
      )) as any[];
    }

    const marketplaceDb = marketplaceDbRaw.map((row: any) => ({
      id: row.id,
      userId: row.userId,
      title: row.title,
      description: row.description,
      price: row.price,
      currency: row.currency,
      category: row.category,
      location: row.location,
      images: row.images,
      createdAt: row.createdAt,
      moderationStatus: row.moderationStatus,
      createdVia: row.createdVia || 'mini_app',
      user: {
        id: row.userId,
        telegramId: row.telegramId,
        username: row.username,
        firstName: row.firstName,
        lastName: row.lastName,
        email: row.email || null,
      },
    }));

    const totalQuery = `
      SELECT COUNT(*) as count
      FROM "Listing" l
      WHERE (l."moderationStatus" = ? OR l.status = 'pending_moderation')
        ${viaClause}
        ${originClause}
    `;
    let total = marketplaceDb.length;
    try {
      const totalResult = (await prisma.$queryRawUnsafe(
        totalQuery,
        status
      )) as Array<{ count: bigint }>;
      total = Number(totalResult[0]?.count || 0);
    } catch {
      /* keep length fallback */
    }

    const marketplaceListings = marketplaceDb.map((l: any) => ({
      id: l.id,
      userId: l.userId,
      title: l.title,
      description: l.description,
      price: l.price,
      currency: l.currency,
      category: l.category,
      location: l.location,
      images: l.images,
      createdAt: l.createdAt,
      moderationStatus: l.moderationStatus,
      createdVia: l.createdVia || 'mini_app',
      user: {
        id: l.user.id,
        telegramId: typeof l.user.telegramId === 'bigint' 
          ? l.user.telegramId.toString() 
          : (l.user.telegramId?.toString() || null),
        username: l.user.username,
        firstName: l.user.firstName,
        lastName: l.user.lastName,
        email: l.user.email || null,
      },
    }));

    console.log('[Moderation API - Marketplace] Found listings:', marketplaceListings.length, 'Total:', total);

    return NextResponse.json({
      listings: marketplaceListings,
      total,
      hasMore: offset + marketplaceListings.length < total,
    });
  } catch (error) {
    console.error('Error fetching marketplace moderation listings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch listings' },
      { status: 500 }
    );
  }
}

// Схвалити/відхилити оголошення з маркетплейсу
export async function POST(request: NextRequest) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureListingApiRawColumns();

    const body = await request.json();
    const { listingId, action, reason } = body;
    const id = Number(listingId);

    if (!id || !action) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (action !== 'approve' && action !== 'reject') {
      return NextResponse.json(
        { error: 'Invalid action' },
        { status: 400 }
      );
    }

    if (action === 'reject' && !reason) {
      return NextResponse.json(
        { error: 'Rejection reason is required' },
        { status: 400 }
      );
    }

    const listing = await getListingWithUser(id);
    if (!listing) {
      return NextResponse.json(
        { error: 'Listing not found' },
        { status: 404 }
      );
    }

    if (action === 'approve') {
      await approveListing(listing);
      return NextResponse.json({
        success: true,
        message: 'Listing approved',
      });
    } else {
      const refundInfo = await rejectListing(listing, reason);
      return NextResponse.json({
        success: true,
        message: 'Listing rejected and funds refunded',
        refundInfo,
      });
    }
  } catch (error) {
    console.error('Error moderating marketplace listing:', error);
    const details = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: 'Failed to moderate listing', details },
      { status: 500 }
    );
  }
}
