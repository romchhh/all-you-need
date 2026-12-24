import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isCronAuthorized } from '@/lib/cron-auth';
import { notifyWebUser } from '@/lib/web-notifications';
import { listingHref } from '@/lib/urls';
import { ensureWebNotificationTable } from '@/lib/web-notifications';

async function alreadyNotified(userId: number, type: string, href: string): Promise<boolean> {
  await ensureWebNotificationTable();
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT id FROM "WebNotification" WHERE "userId" = ? AND type = ? AND href = ? LIMIT 1`,
    userId,
    type,
    href,
  )) as Array<{ id: number }>;
  return rows.length > 0;
}

export async function POST(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await prisma.listing.findMany({
      where: {
        updatedAt: { gte: since },
        status: { in: ['active', 'approved', 'rejected'] },
      },
      select: {
        id: true,
        userId: true,
        title: true,
        status: true,
        rejectionReason: true,
      },
      take: 300,
      orderBy: { updatedAt: 'desc' },
    });

    let notified = 0;
    for (const row of rows) {
      const approved = row.status === 'active' || row.status === 'approved';
      const type = approved ? 'listing_approved' : 'listing_rejected';
      const href = approved ? listingHref(row.id, row.title) : `/sell/${row.id}`;
      if (await alreadyNotified(row.userId, type, href)) continue;
      if (approved) {
        await notifyWebUser({
          userId: row.userId,
          type,
          titleUk: 'Оголошення опубліковано',
          titleRu: 'Объявление опубликовано',
          bodyUk: `«${row.title}» пройшло модерацію і вже видно покупцям.`,
          bodyRu: `«${row.title}» прошло модерацию и уже видно покупателям.`,
          href,
        });
      } else {
        const reason = (row.rejectionReason || '').trim();
        await notifyWebUser({
          userId: row.userId,
          type,
          titleUk: 'Оголошення відхилено',
          titleRu: 'Объявление отклонено',
          bodyUk: reason
            ? `«${row.title}» не пройшло модерацію: ${reason}`
            : `«${row.title}» не пройшло модерацію. Відредагуйте і надішліть знову.`,
          bodyRu: reason
            ? `«${row.title}» не прошло модерацию: ${reason}`
            : `«${row.title}» не прошло модерацию. Отредактируйте и отправьте снова.`,
          href,
        });
      }
      notified += 1;
    }

    return NextResponse.json({ ok: true, notified, scanned: rows.length });
  } catch (error) {
    console.error('[cron/notify-moderation]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
