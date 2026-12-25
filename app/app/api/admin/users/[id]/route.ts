import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { executeWithRetry } from '@/lib/prisma';
import { requireAdminAuth } from '@/utils/adminAuth';
import { usersLegacyTelegramIdWhere } from '@/lib/dbSql';

function rowValue(row: Record<string, unknown>, key: string): unknown {
  if (row[key] != null) return row[key];
  const lower = key.toLowerCase();
  if (row[lower] != null) return row[lower];
  return row[key];
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  if (value == null) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function bool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'bigint') return value !== BigInt(0);
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    return v === '1' || v === 'true' || v === 't' || v === 'yes';
  }
  return Boolean(value);
}

function asIso(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString();
}

async function loadUserRow(userId: number): Promise<Record<string, unknown> | null> {
  const withSession = `
    SELECT
      u.id,
      CAST(u.telegramId AS TEXT) as telegramId,
      u.username,
      u.firstName,
      u.lastName,
      u.phone,
      u.avatar,
      u.balance,
      u.rating,
      u.reviewsCount,
      u.isActive,
      u.createdAt,
      u.updatedAt,
      (SELECT MAX(us2.lastActiveAt) FROM UserSession us2 WHERE us2.userId = u.id) as lastActiveAt,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id) as listingsCount,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status = 'active') as activeListingsCount,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status IN ('pending', 'pending_moderation')) as pendingListingsCount,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status = 'sold') as soldListingsCount,
      (SELECT COALESCE(SUM(views), 0) FROM Listing WHERE userId = u.id) as totalViews,
      (SELECT COUNT(*) FROM Favorite WHERE userId = u.id) as favoritesCount
    FROM User u
    WHERE u.id = ?
  `;

  const withoutSession = `
    SELECT
      u.id,
      CAST(u.telegramId AS TEXT) as telegramId,
      u.username,
      u.firstName,
      u.lastName,
      u.phone,
      u.avatar,
      u.balance,
      u.rating,
      u.reviewsCount,
      u.isActive,
      u.createdAt,
      u.updatedAt,
      NULL as lastActiveAt,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id) as listingsCount,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status = 'active') as activeListingsCount,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status IN ('pending', 'pending_moderation')) as pendingListingsCount,
      (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status = 'sold') as soldListingsCount,
      (SELECT COALESCE(SUM(views), 0) FROM Listing WHERE userId = u.id) as totalViews,
      (SELECT COUNT(*) FROM Favorite WHERE userId = u.id) as favoritesCount
    FROM User u
    WHERE u.id = ?
  `;

  const simple = `
    SELECT
      u.id,
      CAST(u.telegramId AS TEXT) as telegramId,
      u.username,
      u.firstName,
      u.lastName,
      u.phone,
      u.avatar,
      u.balance,
      u.rating,
      u.reviewsCount,
      u.isActive,
      u.createdAt,
      u.updatedAt,
      NULL as lastActiveAt,
      0 as listingsCount,
      0 as activeListingsCount,
      0 as pendingListingsCount,
      0 as soldListingsCount,
      0 as totalViews,
      0 as favoritesCount
    FROM User u
    WHERE u.id = ?
  `;

  try {
    const rows = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(withSession, userId),
    )) as Record<string, unknown>[];
    if (rows[0]) return rows[0];
  } catch (err) {
    console.warn('[admin/users/:id] withSession query failed:', (err as Error)?.message || err);
  }

  try {
    const rows = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(withoutSession, userId),
    )) as Record<string, unknown>[];
    if (rows[0]) return rows[0];
  } catch (err) {
    console.warn('[admin/users/:id] withoutSession query failed:', (err as Error)?.message || err);
  }

  try {
    const rows = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(simple, userId),
    )) as Record<string, unknown>[];
    return rows[0] || null;
  } catch (err) {
    console.error('[admin/users/:id] simple query failed:', (err as Error)?.message || err);
    throw err;
  }
}

async function deleteUserCascade(userId: number, telegramId: string | null): Promise<void> {
  const run = async (sql: string, ...params: unknown[]) => {
    try {
      await prisma.$executeRawUnsafe(sql, ...params);
    } catch (err) {
      // Table may not exist on older instances
      console.warn('[admin/users/:id] cleanup skipped:', sql.split('\n')[0], (err as Error)?.message);
    }
  };

  // Soft-FK / manually created tables that often lack ON DELETE CASCADE
  await run('DELETE FROM UserSession WHERE userId = ?', userId);
  await run('DELETE FROM Admin WHERE userId = ?', userId);
  await run(
    'DELETE FROM BusinessReviewInvite WHERE viewerUserId = ? OR businessUserId = ?',
    userId,
    userId,
  );
  await run('DELETE FROM Review WHERE targetId = ?', userId);
  await run('DELETE FROM AnalyticsEvent WHERE userId = ?', userId);
  await run('DELETE FROM AuthIdentity WHERE userId = ?', userId);

  if (telegramId) {
    await run(`DELETE FROM users_legacy WHERE ${usersLegacyTelegramIdWhere('?')}`, telegramId);
    await run('DELETE FROM UserSession WHERE CAST(telegramId AS TEXT) = ?', telegramId);
  }

  // Prisma relations with ON DELETE CASCADE (AuthIdentity already cleared)
  try {
    await executeWithRetry(() => prisma.user.delete({ where: { id: userId } }));
    return;
  } catch (err) {
    console.warn(
      '[admin/users/:id] prisma.user.delete failed, falling back to raw:',
      (err as Error)?.message || err,
    );
  }

  // Manual cascade for remaining common children, then User
  await run('DELETE FROM BusinessFollow WHERE followerUserId = ?', userId);
  await run(
    `DELETE FROM BusinessFollow WHERE businessProfileId IN (SELECT id FROM BusinessProfile WHERE userId = ?)`,
    userId,
  );
  await run('DELETE FROM BusinessSubscriptionPurchase WHERE userId = ?', userId);
  await run('DELETE FROM BusinessProfile WHERE userId = ?', userId);
  await run('DELETE FROM SearchSubscription WHERE userId = ?', userId);
  await run('DELETE FROM CitySubscription WHERE userId = ?', userId);
  await run('DELETE FROM Favorite WHERE userId = ?', userId);
  await run('DELETE FROM PromotionPurchase WHERE userId = ?', userId);
  await run('DELETE FROM ListingPackagePurchase WHERE userId = ?', userId);
  await run('DELETE FROM Payment WHERE userId = ?', userId);
  await run('DELETE FROM "Transaction" WHERE userId = ?', userId);
  await run('DELETE FROM Review WHERE userId = ?', userId);
  await run('DELETE FROM UserShareChat WHERE userId = ?', userId);
  await run('DELETE FROM ShareDistributionLog WHERE userId = ?', userId);
  await run('DELETE FROM TelegramListing WHERE userId = ?', userId);
  await run('DELETE FROM Listing WHERE userId = ?', userId);

  const deleted = await executeWithRetry(() =>
    prisma.$executeRawUnsafe('DELETE FROM User WHERE id = ?', userId),
  );
  if (typeof deleted === 'number' && deleted === 0) {
    throw new Error('USER_NOT_FOUND');
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminAuth();

    const { id } = await params;
    const userId = parseInt(id, 10);

    if (isNaN(userId)) {
      return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
    }

    const user = await loadUserRow(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const listings = await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT id, title, status, views, promotionType, promotionEnds, createdAt
         FROM Listing WHERE userId = ? ORDER BY createdAt DESC LIMIT 100`,
        userId,
      ) as Promise<Array<Record<string, unknown>>>,
    ).catch(() => [] as Array<Record<string, unknown>>);

    const firstName = (rowValue(user, 'firstName') as string | null) || null;
    const lastName = (rowValue(user, 'lastName') as string | null) || null;
    const username = (rowValue(user, 'username') as string | null) || null;

    return NextResponse.json({
      id: num(rowValue(user, 'id')),
      telegramId: rowValue(user, 'telegramId') != null ? String(rowValue(user, 'telegramId')) : '',
      username,
      firstName,
      lastName,
      fullName:
        firstName && lastName
          ? `${firstName} ${lastName}`.trim()
          : firstName || username || 'Користувач',
      phone: (rowValue(user, 'phone') as string | null) || null,
      avatar: (rowValue(user, 'avatar') as string | null) || null,
      balance: num(rowValue(user, 'balance')),
      rating: num(rowValue(user, 'rating'), 5),
      reviewsCount: num(rowValue(user, 'reviewsCount')),
      isActive: bool(rowValue(user, 'isActive')),
      createdAt: asIso(rowValue(user, 'createdAt')),
      updatedAt: asIso(rowValue(user, 'updatedAt')),
      lastActiveAt: asIso(rowValue(user, 'lastActiveAt')),
      stats: {
        listingsCount: num(rowValue(user, 'listingsCount')),
        activeListingsCount: num(rowValue(user, 'activeListingsCount')),
        pendingListingsCount: num(rowValue(user, 'pendingListingsCount')),
        soldListingsCount: num(rowValue(user, 'soldListingsCount')),
        totalViews: num(rowValue(user, 'totalViews')),
        favoritesCount: num(rowValue(user, 'favoritesCount')),
      },
      recentListings: listings.map((l) => ({
        id: num(rowValue(l, 'id')),
        title: String(rowValue(l, 'title') || ''),
        status: String(rowValue(l, 'status') || ''),
        views: num(rowValue(l, 'views')),
        promotionType: (rowValue(l, 'promotionType') as string | null) || null,
        promotionEnds: asIso(rowValue(l, 'promotionEnds')),
        createdAt: asIso(rowValue(l, 'createdAt')),
      })),
    });
  } catch (error: any) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error fetching user:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch user',
        details: process.env.NODE_ENV === 'development' ? String(error?.message || error) : undefined,
      },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminAuth();

    const { id } = await params;
    const userId = parseInt(id, 10);

    if (isNaN(userId)) {
      return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
    }

    const body = await request.json();
    const { isActive } = body;

    if (typeof isActive !== 'boolean') {
      return NextResponse.json({ error: 'isActive must be a boolean' }, { status: 400 });
    }

    await executeWithRetry(() =>
      prisma.$executeRawUnsafe(
        `UPDATE User SET isActive = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`,
        isActive ? 1 : 0,
        userId,
      ),
    );

    return NextResponse.json({ success: true, isActive });
  } catch (error: any) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error updating user status:', error);
    return NextResponse.json({ error: 'Failed to update user status' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminAuth();

    const { id } = await params;
    const userId = parseInt(id, 10);

    if (isNaN(userId)) {
      return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
    }

    const existing = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT id, CAST(telegramId AS TEXT) as telegramId FROM User WHERE id = ?`,
        userId,
      ),
    )) as Array<{ id: number; telegramId: string | null }>;

    if (!existing[0]) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const telegramId = existing[0].telegramId ? String(existing[0].telegramId) : null;

    try {
      await deleteUserCascade(userId, telegramId);
    } catch (err: any) {
      if (err?.message === 'USER_NOT_FOUND') {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }
      throw err;
    }

    return NextResponse.json({
      success: true,
      resetRegistration: Boolean(telegramId),
      telegramId,
    });
  } catch (error: any) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error deleting user:', error);
    return NextResponse.json(
      {
        error: 'Failed to delete user',
        details: String(error?.message || error),
      },
      { status: 500 },
    );
  }
}
