import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import {
  ensureReviewExtraColumns,
  listPublicReviews,
  recomputeUserRating,
} from '@/lib/reviews';

/** GET ?targetUserId= — public reviews for a seller/business owner */
export async function GET(request: NextRequest) {
  try {
    const targetUserId = Number(request.nextUrl.searchParams.get('targetUserId') || 0);
    if (!targetUserId) {
      return NextResponse.json({ error: 'targetUserId required' }, { status: 400 });
    }
    const reviews = await listPublicReviews(targetUserId);
    const viewerId = await requireSessionUserId();
    let viewerHasReviewed = false;
    if (viewerId != null) {
      const existing = await prisma.review.findFirst({
        where: { userId: viewerId, targetId: targetUserId },
        select: { id: true },
      });
      viewerHasReviewed = Boolean(existing);
    }
    return NextResponse.json({ reviews, viewerHasReviewed });
  } catch (error) {
    console.error('[GET /api/reviews]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

/** POST — leave a review (session user → targetUserId) */
export async function POST(request: NextRequest) {
  try {
    await ensureReviewExtraColumns();
    const authorId = await requireSessionUserId();
    if (authorId == null) {
      return NextResponse.json({ error: 'Unauthorized', code: 'LOGIN_REQUIRED' }, { status: 401 });
    }

    const body = await request.json();
    const targetUserId = Number(body.targetUserId);
    const ratingRaw = Number(body.rating);
    const comment =
      typeof body.comment === 'string' && body.comment.trim()
        ? body.comment.trim().slice(0, 2000)
        : null;
    const listingIdRaw = body.listingId != null ? Number(body.listingId) : null;
    const listingId =
      listingIdRaw != null && Number.isFinite(listingIdRaw) && listingIdRaw > 0
        ? listingIdRaw
        : null;

    if (!Number.isFinite(targetUserId) || targetUserId <= 0) {
      return NextResponse.json({ error: 'Invalid targetUserId' }, { status: 400 });
    }
    if (!Number.isFinite(ratingRaw) || ratingRaw < 1 || ratingRaw > 5) {
      return NextResponse.json({ error: 'Invalid rating' }, { status: 400 });
    }
    const rating = Math.round(ratingRaw);

    if (authorId === targetUserId) {
      return NextResponse.json({ error: 'Cannot review yourself' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const existing = await prisma.review.findFirst({
      where: { userId: authorId, targetId: targetUserId },
    });
    if (existing) {
      return NextResponse.json({ error: 'Review already exists' }, { status: 409 });
    }

    const invite = await prisma.businessReviewInvite.findUnique({
      where: {
        viewerUserId_businessUserId: {
          viewerUserId: authorId,
          businessUserId: targetUserId,
        },
      },
      select: { id: true },
    });

    const review = await prisma.review.create({
      data: {
        userId: authorId,
        targetId: targetUserId,
        listingId,
        rating,
        comment,
        hadTradeGroundContact: Boolean(invite),
      },
    });

    await recomputeUserRating(targetUserId);
    const { notifyWebUser } = await import('@/lib/web-notifications');
    void notifyWebUser({
      userId: targetUserId,
      type: 'review',
      titleUk: 'Новий відгук',
      titleRu: 'Новый отзыв',
      bodyUk: `Вам залишили відгук на ${rating} з 5.`,
      bodyRu: `Вам оставили отзыв на ${rating} из 5.`,
      href: '/profile',
    }).catch((err) => console.error('[reviews] notify', err));

    const author = await getSessionUser();
    const authorName =
      [author?.firstName, author?.lastName].filter(Boolean).join(' ').trim() ||
      author?.name?.trim() ||
      author?.username ||
      'User';

    return NextResponse.json({
      success: true,
      review: {
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt.toISOString(),
        authorName,
        ownerReply: null,
        ownerRepliedAt: null,
        hadTradeGroundContact: review.hadTradeGroundContact,
      },
    });
  } catch (error) {
    console.error('[POST /api/reviews]', error);
    return NextResponse.json({ error: 'Failed to create review' }, { status: 500 });
  }
}
