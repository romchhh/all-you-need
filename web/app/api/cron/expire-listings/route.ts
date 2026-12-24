import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { notifyWebUser, ensureWebNotificationTable } from '@/lib/web-notifications';

/**
 * Expire / auto-renew marketplace listings past expiresAt.
 * Requires CRON_SECRET in production.
 */
function authorize(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== 'production';
  }
  const auth = request.headers.get('authorization') || request.headers.get('x-cron-secret');
  return auth === `Bearer ${secret}` || auth === secret;
}

export async function POST(request: NextRequest) {
  if (!authorize(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const now = new Date();
    const due = await prisma.listing.findMany({
      where: {
        status: { in: ['active', 'approved'] },
        expiresAt: { lt: now },
      },
      select: { id: true, autoRenew: true, userId: true, title: true },
      take: 200,
    });

    let renewed = 0;
    let expired = 0;
    let warned = 0;

    const warnFrom = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
    const warnTo = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const soon = await prisma.listing.findMany({
      where: {
        status: { in: ['active', 'approved'] },
        autoRenew: false,
        expiresAt: { gte: warnFrom, lt: warnTo },
      },
      select: { id: true, userId: true, title: true },
      take: 200,
    });
    await ensureWebNotificationTable();
    for (const row of soon) {
      const href = `/sell/${row.id}`;
      const existing = (await prisma.$queryRawUnsafe(
        `SELECT id FROM "WebNotification" WHERE "userId" = ? AND type = ? AND href = ? LIMIT 1`,
        row.userId,
        'listing_expiring',
        href,
      )) as Array<{ id: number }>;
      if (existing.length) continue;
      void notifyWebUser({
        userId: row.userId,
        type: 'listing_expiring',
        titleUk: 'Оголошення скоро закінчиться',
        titleRu: 'Объявление скоро закончится',
        bodyUk: `«${row.title}» закінчиться через 3 дні. Увімкніть автопродовження або продовжіть вручну.`,
        bodyRu: `«${row.title}» закончится через 3 дня. Включите автопродление или продлите вручную.`,
        href,
      }).catch(() => undefined);
      warned += 1;
    }

    for (const row of due) {
      if (row.autoRenew) {
        const next = new Date();
        next.setDate(next.getDate() + 30);
        await prisma.listing.update({
          where: { id: row.id },
          data: { expiresAt: next, updatedAt: now },
        });
        void notifyWebUser({
          userId: row.userId,
          type: 'listing_renewed',
          titleUk: 'Оголошення продовжено',
          titleRu: 'Объявление продлено',
          bodyUk: `«${row.title}» автоматично продовжено на 30 днів.`,
          bodyRu: `«${row.title}» автоматически продлено на 30 дней.`,
          href: '/profile',
        }).catch(() => undefined);
        renewed += 1;
      } else {
        await prisma.listing.update({
          where: { id: row.id },
          data: { status: 'expired', updatedAt: now },
        });
        void notifyWebUser({
          userId: row.userId,
          type: 'listing_expired',
          titleUk: 'Термін оголошення закінчився',
          titleRu: 'Срок объявления истёк',
          bodyUk: `«${row.title}» знято з публікації. Його можна знову активувати в кабінеті.`,
          bodyRu: `«${row.title}» снято с публикации. Его можно снова активировать в кабинете.`,
          href: '/profile',
        }).catch(() => undefined);
        expired += 1;
      }
    }

    return NextResponse.json({ ok: true, renewed, expired, warned, scanned: due.length });
  } catch (error) {
    console.error('[cron/expire-listings]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
