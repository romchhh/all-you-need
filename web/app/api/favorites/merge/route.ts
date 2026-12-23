import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { publicListingWhere } from '@/lib/catalog-filters';

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const listingIds = Array.isArray(body.listingIds)
      ? body.listingIds.map((id: unknown) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0)
      : [];
    if (!listingIds.length) return NextResponse.json({ ok: true, merged: 0 });

    const publicRows = await prisma.listing.findMany({
      where: { AND: [publicListingWhere(), { id: { in: listingIds } }] },
      select: { id: true },
    });
    const existing = await prisma.favorite.findMany({
      where: { userId, listingId: { in: publicRows.map((row) => row.id) } },
      select: { listingId: true },
    });
    const have = new Set(existing.map((row) => row.listingId));
    const toCreate = publicRows.filter((row) => !have.has(row.id));
    if (toCreate.length) {
      await prisma.favorite.createMany({
        data: toCreate.map((row) => ({ userId, listingId: row.id })),
        skipDuplicates: true,
      });
    }
    return NextResponse.json({ ok: true, merged: toCreate.length });
  } catch (error) {
    console.error('[POST /api/favorites/merge]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
