import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { downgradeWebProToFreeBusiness } from '@/lib/payments/downgradeBusiness';

/**
 * Downgrade expired Business Pro → free Business.
 * Auth: Authorization: Bearer $CRON_SECRET
 */
async function handleExpire(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET || 'your-secret-key';
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const due = await prisma.businessProfile.findMany({
      where: {
        subscriptionStatus: 'active',
        plan: 'business_pro',
        subscriptionEndsAt: { lt: now },
      },
      take: 200,
      select: { id: true, userId: true, subscriptionEndsAt: true },
    });

    for (const row of due) {
      await downgradeWebProToFreeBusiness(row.userId, row.id, row.subscriptionEndsAt);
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
