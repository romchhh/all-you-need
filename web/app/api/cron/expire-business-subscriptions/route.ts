import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { downgradeWebProToFreeBusiness } from '@/lib/payments/downgradeBusiness';
import { notifyWebUser } from '@/lib/web-notifications';

/**
 * Downgrade expired Business Pro → free Business.
 * Auth: Authorization: Bearer $CRON_SECRET
 */
async function handleExpire(request: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    } else {
      const authHeader = request.headers.get('authorization') || request.headers.get('x-cron-secret');
      if (authHeader !== `Bearer ${secret}` && authHeader !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const now = new Date();
    const due = await prisma.businessProfile.findMany({
      where: {
        subscriptionStatus: 'active',
        plan: 'business_pro',
        subscriptionEndsAt: { lt: now },
      },
      take: 200,
      select: { id: true, userId: true, subscriptionEndsAt: true, businessName: true },
    });

    for (const row of due) {
      await downgradeWebProToFreeBusiness(row.userId, row.id, row.subscriptionEndsAt);
      void notifyWebUser({
        userId: row.userId,
        type: 'business_pro_expired',
        titleUk: 'Business Pro закінчився',
        titleRu: 'Business Pro закончился',
        bodyUk: `Тариф Pro для «${row.businessName}» завершився. Профіль лишається на безкоштовному Business.`,
        bodyRu: `Тариф Pro для «${row.businessName}» закончился. Профиль остаётся на бесплатном Business.`,
        href: '/profile',
      }).catch(() => undefined);
    }

    return NextResponse.json({ success: true, expired: due.length });
  } catch (error) {
    console.error('[cron expire-business-subscriptions]', error);
    return NextResponse.json(
      { error: 'Failed to expire business subscriptions' },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  return handleExpire(request);
}

export async function POST(request: NextRequest) {
  return handleExpire(request);
}
