import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import {
  EMPTY_BUSINESS_STATS,
  getWebBusinessProAnalytics,
  getWebBusinessStats,
} from '@/lib/business-stats';

export async function GET(request: NextRequest) {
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

    const rawPeriod = Number(request.nextUrl.searchParams.get('period') || 30);
    const periodDays = rawPeriod === 7 || rawPeriod === 90 ? rawPeriod : 30;
    const stats = await getWebBusinessStats(userId, periodDays);
    const isPro = (profile.plan || '').toLowerCase() === 'business_pro';
    const pro = isPro ? await getWebBusinessProAnalytics(userId) : null;
    return NextResponse.json({
      ...stats,
      plan: profile.plan,
      businessName: profile.businessName,
      subscriptionStatus: profile.subscriptionStatus,
      pro,
    });
  } catch (error) {
    console.error('[GET /api/business-profile/stats]', error);
    return NextResponse.json(EMPTY_BUSINESS_STATS);
  }
}
