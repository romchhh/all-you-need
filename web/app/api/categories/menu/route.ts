import { NextResponse } from 'next/server';
import { listCategoryShowcases } from '@/lib/categories';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Counts + cover images for desktop category mega-menu. */
export async function GET() {
  try {
    const [showcases, freeCount, total] = await Promise.all([
      listCategoryShowcases(),
      prisma.listing.count({
        where: { status: { in: ['active', 'approved'] }, isFree: true },
      }).catch(() => 0),
      prisma.listing.count({
        where: { status: { in: ['active', 'approved'] } },
      }).catch(() => 0),
    ]);

    const byId: Record<string, { count: number; images: string[] }> = {};
    for (const row of showcases) {
      byId[row.id] = { count: row.count, images: row.images };
    }
    byId.free = { count: freeCount, images: [] };

    return NextResponse.json({ total, byId });
  } catch (error) {
    console.error('[api/categories/menu]', error);
    return NextResponse.json({ total: 0, byId: {} });
  }
}
