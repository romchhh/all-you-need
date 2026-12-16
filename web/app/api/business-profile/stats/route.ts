import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { EMPTY_BUSINESS_STATS, getWebBusinessStats } from '@/lib/business-stats';

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.businessProfile.findUnique({ where: { userId } });
    if (!profile) {
      return NextResponse.json({ error: 'Business profile not found' }, { status: 404 });
    }

    if (profile.subscriptionStatus === 'draft') {
      return NextResponse.json(EMPTY_BUSINESS_STATS);
    }

    const stats = await getWebBusinessStats(userId);
    return NextResponse.json({
      ...stats,
      plan: profile.plan,
      businessName: profile.businessName,
      subscriptionStatus: profile.subscriptionStatus,
    });
  } catch (error) {
    console.error('[GET /api/business-profile/stats]', error);
    return NextResponse.json(EMPTY_BUSINESS_STATS);
  }
}
