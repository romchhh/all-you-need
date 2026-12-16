import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';

/**
 * Toggle Business Pro auto-renew (session auth).
 * Turning off schedules downgrade to free Business after the paid period ends.
 */
export async function PATCH(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const autoRenew = body.autoRenew;
    if (typeof autoRenew !== 'boolean') {
      return NextResponse.json({ error: 'autoRenew is required' }, { status: 400 });
    }

    const profile = await prisma.businessProfile.findUnique({ where: { userId } });
    if (!profile) {
      return NextResponse.json({ error: 'Business profile not found' }, { status: 404 });
    }

    if ((profile.plan || '').toLowerCase() !== 'business_pro') {
      return NextResponse.json(
        { error: 'Auto-renew applies only to Business Pro' },
        { status: 400 },
      );
    }

    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: { subscriptionAutoRenew: autoRenew, updatedAt: new Date() },
    });

    return NextResponse.json({
      ok: true,
      subscriptionAutoRenew: autoRenew,
      scheduledDowngrade: autoRenew === false,
    });
  } catch (error) {
    console.error('[PATCH /api/business-profile/auto-renew]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update auto-renew' },
      { status: 500 },
    );
  }
}
