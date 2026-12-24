import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import {
  listWebNotifications,
  unreadWebNotificationCount,
} from '@/lib/web-notifications';
import { prisma } from '@/lib/prisma';
import { ensureWebNotificationTable } from '@/lib/web-notifications';

export async function GET(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (request.nextUrl.searchParams.get('count') === '1') {
      const unread = await unreadWebNotificationCount(userId);
      return NextResponse.json({ unread });
    }
    const [items, unread] = await Promise.all([
      listWebNotifications(userId),
      unreadWebNotificationCount(userId),
    ]);
    return NextResponse.json({ items, unread });
  } catch (error) {
    console.error('[GET /api/notifications]', error);
    return NextResponse.json({ items: [], unread: 0 }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    await ensureWebNotificationTable();
    if (body.all === true) {
      await prisma.$executeRawUnsafe(
        `UPDATE "WebNotification" SET "readAt" = NOW() WHERE "userId" = ? AND "readAt" IS NULL`,
        userId,
      );
      return NextResponse.json({ ok: true });
    }
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    }
    await prisma.$executeRawUnsafe(
      `UPDATE "WebNotification" SET "readAt" = NOW() WHERE id = ? AND "userId" = ?`,
      id,
      userId,
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/notifications]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
