import { NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const listings = await prisma.listing.findMany({
      where: { userId },
      select: {
        id: true,
        title: true,
        status: true,
        views: true,
        promotionType: true,
        promotionEnds: true,
        createdAt: true,
        publishedAt: true,
      },
      orderBy: { views: 'desc' },
      take: 100,
    });

    const totalViews = listings.reduce((s, l) => s + (l.views || 0), 0);
    const active = listings.filter((l) => l.status === 'active' || l.status === 'approved');
    const promoted = listings.filter(
      (l) => l.promotionType && l.promotionEnds && l.promotionEnds > new Date(),
    );

    const promos = (await prisma.$queryRawUnsafe(
      `SELECT id, "listingId", "promotionType", price, status, "startsAt", "endsAt", "createdAt"
       FROM "PromotionPurchase"
       WHERE "userId" = ?
       ORDER BY "createdAt" DESC
       LIMIT 30`,
      userId,
    )) as Array<{
      id: number;
      listingId: number | null;
      promotionType: string;
      price: number;
      status: string;
      startsAt: string | null;
      endsAt: string | null;
      createdAt: Date | string;
    }>;

    return NextResponse.json({
      totals: {
        listings: listings.length,
        active: active.length,
        views: totalViews,
        promoted: promoted.length,
      },
      listings: listings.map((l) => ({
        id: l.id,
        title: l.title,
        status: l.status,
        views: l.views || 0,
        promotionType: l.promotionType,
        promotionEnds: l.promotionEnds,
      })),
      promotionHistory: promos,
    });
  } catch (error) {
    console.error('[GET /api/user/analytics]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
