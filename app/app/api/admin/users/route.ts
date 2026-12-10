import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { executeWithRetry } from '@/lib/prisma';
import { requireAdminAuth } from '@/utils/adminAuth';

export async function GET(request: NextRequest) {
  try {
    await requireAdminAuth();

    const searchParams = request.nextUrl.searchParams;
    const dateFrom = searchParams.get('dateFrom'); // Фільтр по даті реєстрації
    const dateTo = searchParams.get('dateTo');
    const activeFrom = searchParams.get('activeFrom'); // Фільтр по даті останньої активності
    const activeTo = searchParams.get('activeTo');
    const channelRaw = (searchParams.get('channel') || 'all').toLowerCase();
    const channel =
      channelRaw === 'telegram' || channelRaw === 'web' || channelRaw === 'website'
        ? channelRaw === 'website'
          ? 'web'
          : channelRaw
        : 'all';
    const qRaw = searchParams.get('q')?.trim() || '';
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    // Telegram vs сайт: telegramId / AuthIdentity.provider
    if (channel === 'telegram') {
      whereClause += ` AND (
        u.telegramId IS NOT NULL
        OR EXISTS (
          SELECT 1 FROM "AuthIdentity" ai
          WHERE ai."userId" = u.id AND ai.provider = 'telegram'
        )
      )`;
    } else if (channel === 'web') {
      whereClause += ` AND u.telegramId IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "AuthIdentity" ai
          WHERE ai."userId" = u.id AND ai.provider = 'telegram'
        )
        AND (
          u.email IS NOT NULL
          OR EXISTS (
            SELECT 1 FROM "AuthIdentity" ai2
            WHERE ai2."userId" = u.id AND ai2.provider IN ('google', 'credentials')
          )
        )`;
    }

    // Пошук за @username, телефоном (цифри) або фрагментом Telegram ID / email
    if (qRaw.length > 0) {
      const usernamePart = qRaw.replace(/^@/, '').trim();
      const digitPart = qRaw.replace(/\D/g, '');
      const ors: string[] = [];

      if (usernamePart.length >= 1) {
        ors.push('LOWER(u.username) LIKE LOWER(?)');
        params.push(`%${usernamePart}%`);
        ors.push('LOWER(COALESCE(u.email, \'\')) LIKE LOWER(?)');
        params.push(`%${usernamePart}%`);
        ors.push('LOWER(COALESCE(u.name, \'\')) LIKE LOWER(?)');
        params.push(`%${usernamePart}%`);
      }
      if (digitPart.length >= 2) {
        ors.push(
          "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(u.phone, ''), ' ', ''), '-', ''), '+', ''), '(', ''), ')', '') LIKE ?"
        );
        params.push(`%${digitPart}%`);
        ors.push('CAST(u.telegramId AS TEXT) LIKE ?');
        params.push(`%${digitPart}%`);
      }

      if (ors.length > 0) {
        whereClause += ` AND (${ors.join(' OR ')})`;
      } else {
        whereClause += ' AND 1=0';
      }
    }

    // Фільтр по даті реєстрації
    if (dateFrom) {
      whereClause += ' AND u.createdAt >= ?';
      params.push(new Date(dateFrom).toISOString());
    }
    if (dateTo) {
      whereClause += ' AND u.createdAt <= ?';
      params.push(new Date(dateTo).toISOString());
    }

    // Фільтр по даті останньої активності (з UserSession)
    const lastActiveExpr = `(SELECT MAX(us2.lastActiveAt) FROM UserSession us2 WHERE us2.userId = u.id)`;
    if (activeFrom || activeTo) {
      if (activeFrom) {
        whereClause += ` AND COALESCE(${lastActiveExpr}, u.createdAt) >= ?`;
        params.push(new Date(activeFrom).toISOString());
      }
      if (activeTo) {
        whereClause += ` AND COALESCE(${lastActiveExpr}, u.createdAt) <= ?`;
        params.push(new Date(activeTo).toISOString());
      }
    }

    const channelExpr = `
      CASE
        WHEN u.telegramId IS NOT NULL THEN 'telegram'
        WHEN EXISTS (
          SELECT 1 FROM "AuthIdentity" ai0
          WHERE ai0."userId" = u.id AND ai0.provider = 'telegram'
        ) THEN 'telegram'
        ELSE 'web'
      END
    `;
    const providersExpr = `(
      SELECT STRING_AGG(DISTINCT ai.provider, ',')
      FROM "AuthIdentity" ai
      WHERE ai."userId" = u.id
    )`;

    const usersQuery = `
      SELECT 
        u.id,
        u.telegramId as telegramId,
        u.email,
        u.name,
        u.username,
        u.firstName,
        u.lastName,
        u.avatar,
        u.balance,
        u.rating,
        u.reviewsCount,
        u.isActive,
        u.createdAt,
        u.updatedAt,
        ${lastActiveExpr} as lastActiveAt,
        ${channelExpr} as registrationChannel,
        ${providersExpr} as authProviders,
        (SELECT COUNT(*) FROM Listing WHERE userId = u.id) as listingsCount,
        (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status = 'active') as activeListingsCount
      FROM "User" u
      ${whereClause}
      ORDER BY COALESCE(${lastActiveExpr}, u.createdAt) DESC
      LIMIT ? OFFSET ?
    `;

    const countQuery = `
      SELECT COUNT(*) as count
      FROM "User" u
      ${whereClause}
    `;

    const fallbackUsersQuery = `
      SELECT 
        u.id,
        u.telegramId as telegramId,
        u.email,
        u.name,
        u.username,
        u.firstName,
        u.lastName,
        u.avatar,
        u.balance,
        u.rating,
        u.reviewsCount,
        u.isActive,
        u.createdAt,
        u.updatedAt,
        NULL as lastActiveAt,
        CASE WHEN u.telegramId IS NOT NULL THEN 'telegram' ELSE 'web' END as registrationChannel,
        NULL as authProviders,
        (SELECT COUNT(*) FROM Listing WHERE userId = u.id) as listingsCount,
        (SELECT COUNT(*) FROM Listing WHERE userId = u.id AND status = 'active') as activeListingsCount
      FROM "User" u
      ${whereClause.replaceAll(lastActiveExpr, 'u.createdAt')}
      ORDER BY u.createdAt DESC
      LIMIT ? OFFSET ?
    `;

    const fallbackCountQuery = `
      SELECT COUNT(*) as count
      FROM User u
      ${whereClause.replaceAll(lastActiveExpr, 'u.createdAt')}
    `;

    const [usersData, totalCountData] = await Promise.all([
      executeWithRetry(() =>
        prisma.$queryRawUnsafe(usersQuery, ...params, limit, offset) as Promise<any[]>
      ).catch(() =>
        executeWithRetry(() =>
          prisma.$queryRawUnsafe(fallbackUsersQuery, ...params, limit, offset) as Promise<any[]>
        )
      ),
      executeWithRetry(() =>
        prisma.$queryRawUnsafe(countQuery, ...params) as Promise<Array<{ count: bigint }>>
      ).catch(() =>
        executeWithRetry(() =>
          prisma.$queryRawUnsafe(fallbackCountQuery, ...params) as Promise<Array<{ count: bigint }>>
        )
      ),
    ]);

    const formattedUsers = usersData.map((user: any) => ({
      id: user.id,
      telegramId: user.telegramId?.toString() || '',
      email: user.email || null,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName:
        user.name ||
        (user.firstName && user.lastName
          ? `${user.firstName} ${user.lastName}`.trim()
          : user.firstName || user.username || user.email || 'Користувач'),
      avatar: user.avatar,
      balance: typeof user.balance === 'bigint' ? Number(user.balance) : user.balance,
      rating: typeof user.rating === 'bigint' ? Number(user.rating) : user.rating,
      reviewsCount: typeof user.reviewsCount === 'bigint' ? Number(user.reviewsCount) : user.reviewsCount,
      isActive: user.isActive === 1 || user.isActive === true,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastActiveAt: user.lastActiveAt || null,
      registrationChannel: user.registrationChannel === 'telegram' ? 'telegram' : 'web',
      authProviders: user.authProviders
        ? String(user.authProviders)
            .split(',')
            .map((p: string) => p.trim())
            .filter(Boolean)
        : [],
      listingsCount: typeof user.listingsCount === 'bigint' ? Number(user.listingsCount) : (user.listingsCount || 0),
      activeListingsCount: typeof user.activeListingsCount === 'bigint' ? Number(user.activeListingsCount) : (user.activeListingsCount || 0),
    }));

    const total = Number(totalCountData[0]?.count || 0);

    return NextResponse.json({
      users: formattedUsers,
      total,
      limit,
      offset,
    });
  } catch (error: any) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    console.error('Error fetching admin users:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}
