import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { scheduleWebBusinessReviewInvite } from '@/lib/review-invite';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const entityType = body.entityType === 'business_profile' ? 'business_profile' : 'listing';
    const entityId = Number(body.entityId);
    if (!Number.isFinite(entityId) || entityId <= 0) {
      return NextResponse.json({ error: 'Invalid entity' }, { status: 400 });
    }
    const userId = await requireSessionUserId();
    if (userId && entityType === 'business_profile') {
      const profile = await prisma.businessProfile.findUnique({
        where: { id: entityId },
        select: { id: true, userId: true, businessName: true },
      });
      if (profile && profile.userId !== userId) {
        await scheduleWebBusinessReviewInvite({
          viewerUserId: userId,
          businessUserId: profile.userId,
          businessProfileId: profile.id,
          businessName: profile.businessName,
        }).catch(() => undefined);
      }
    }
    if (userId && entityType === 'listing') {
      const listing = await prisma.listing.findUnique({
        where: { id: entityId },
        select: {
          userId: true,
          profileType: true,
          user: { select: { businessProfile: { select: { id: true, businessName: true } } } },
        },
      });
      if (listing && listing.userId !== userId && listing.profileType === 'business') {
        await scheduleWebBusinessReviewInvite({
          viewerUserId: userId,
          businessUserId: listing.userId,
          businessProfileId: listing.user.businessProfile?.id,
          businessName: listing.user.businessProfile?.businessName,
        }).catch(() => undefined);
      }
    }
    await prisma.$executeRawUnsafe(
      `INSERT INTO "AnalyticsEvent" ("eventName", "entityType", "entityId", "userId", "createdAt")
       VALUES (?, ?, ?, ?, NOW())`,
      'contact_seller',
      entityType,
      String(entityId),
      userId,
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/analytics/contact]', error);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
