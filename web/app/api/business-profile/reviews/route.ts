import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { ensureReviewExtraColumns, listOwnerReviews } from '@/lib/reviews';

/** GET — reviews for the signed-in business owner */
export async function GET(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.businessProfile.findUnique({ where: { userId } });
    if (!profile) {
      return NextResponse.json({ error: 'No business profile' }, { status: 404 });
    }

    const filter =
      request.nextUrl.searchParams.get('filter') === 'unreplied' ? 'unreplied' : 'all';
    const data = await listOwnerReviews(userId, filter);
    return NextResponse.json(data);
  } catch (error) {
    console.error('[GET /api/business-profile/reviews]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

/** POST — owner reply to a review */
export async function POST(request: NextRequest) {
  try {
    await ensureReviewExtraColumns();
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const reviewId = Number(body.reviewId);
    const reply =
      typeof body.reply === 'string' && body.reply.trim()
        ? body.reply.trim().slice(0, 2000)
        : '';

    if (!Number.isFinite(reviewId) || reviewId <= 0) {
      return NextResponse.json({ error: 'Invalid reviewId' }, { status: 400 });
    }
    if (!reply) {
      return NextResponse.json({ error: 'Reply required' }, { status: 400 });
    }

    const review = await prisma.review.findUnique({ where: { id: reviewId } });
    if (!review || review.targetId !== userId) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: {
        ownerReply: reply,
        ownerRepliedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      review: {
        id: updated.id,
        ownerReply: updated.ownerReply,
        ownerRepliedAt: updated.ownerRepliedAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    console.error('[POST /api/business-profile/reviews]', error);
    return NextResponse.json({ error: 'Failed to save reply' }, { status: 500 });
  }
}
