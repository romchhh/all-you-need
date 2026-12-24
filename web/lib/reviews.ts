import { prisma } from '@/lib/prisma';

export async function ensureReviewExtraColumns(): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "hadTradeGroundContact" BOOLEAN NOT NULL DEFAULT false`,
    );
  } catch {
    /* ignore */
  }
  try {
    await prisma.$executeRawUnsafe(`ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "ownerReply" TEXT`);
  } catch {
    /* ignore */
  }
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "ownerRepliedAt" TIMESTAMP(3)`,
    );
  } catch {
    /* ignore */
  }
}

export async function recomputeUserRating(targetUserId: number): Promise<void> {
  const agg = await prisma.review.aggregate({
    where: { targetId: targetUserId },
    _avg: { rating: true },
    _count: { id: true },
  });

  const reviewsCount = agg._count.id;
  const rating =
    reviewsCount > 0 && agg._avg.rating != null
      ? Math.round(Number(agg._avg.rating) * 10) / 10
      : 0;

  await prisma.user.update({
    where: { id: targetUserId },
    data: { reviewsCount, rating },
  });
}

export type PublicReviewRow = {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  authorName: string;
  ownerReply: string | null;
  ownerRepliedAt: string | null;
  hadTradeGroundContact?: boolean;
};

export async function listPublicReviews(targetUserId: number, limit = 30): Promise<PublicReviewRow[]> {
  await ensureReviewExtraColumns();
  const rows = await prisma.review.findMany({
    where: { targetId: targetUserId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      user: { select: { firstName: true, lastName: true, username: true, name: true } },
    },
  });

  return rows.map((row) => {
    const authorName =
      [row.user.firstName, row.user.lastName].filter(Boolean).join(' ').trim() ||
      row.user.name?.trim() ||
      (row.user.username ? `@${row.user.username}` : 'User');
    return {
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      createdAt: row.createdAt.toISOString(),
      authorName,
      ownerReply: row.ownerReply ?? null,
      ownerRepliedAt: row.ownerRepliedAt?.toISOString() ?? null,
      hadTradeGroundContact: Boolean(row.hadTradeGroundContact),
    };
  });
}

export type OwnerReviewRow = PublicReviewRow & {
  hadTradeGroundContact: boolean;
};

export async function listOwnerReviews(
  targetUserId: number,
  filter: 'all' | 'unreplied' = 'all',
): Promise<{ total: number; unrepliedCount: number; reviews: OwnerReviewRow[] }> {
  await ensureReviewExtraColumns();
  const where =
    filter === 'unreplied'
      ? { targetId: targetUserId, ownerReply: null }
      : { targetId: targetUserId };

  const [total, unrepliedCount, rows] = await Promise.all([
    prisma.review.count({ where: { targetId: targetUserId } }),
    prisma.review.count({ where: { targetId: targetUserId, ownerReply: null } }),
    prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { firstName: true, lastName: true, username: true, name: true } },
      },
    }),
  ]);

  const reviews: OwnerReviewRow[] = rows.map((row) => {
    const authorName =
      [row.user.firstName, row.user.lastName].filter(Boolean).join(' ').trim() ||
      row.user.name?.trim() ||
      (row.user.username ? `@${row.user.username}` : 'User');
    return {
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      createdAt: row.createdAt.toISOString(),
      authorName,
      ownerReply: row.ownerReply ?? null,
      ownerRepliedAt: row.ownerRepliedAt?.toISOString() ?? null,
      hadTradeGroundContact: Boolean(row.hadTradeGroundContact),
    };
  });

  return { total, unrepliedCount, reviews };
}
