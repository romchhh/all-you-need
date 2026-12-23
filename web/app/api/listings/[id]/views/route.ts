import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const listingId = Number((await params).id);
    if (!Number.isFinite(listingId)) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    }

    await prisma.$executeRawUnsafe(
      `UPDATE "Listing" SET views = COALESCE(views, 0) + 1 WHERE id = ? AND status IN ('active', 'approved')`,
      listingId,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "AnalyticsEvent" ("eventName", "entityType", "entityId", "createdAt")
       VALUES (?, ?, ?, NOW())`,
      'listing_view',
      'listing',
      String(listingId),
    ).catch(() => undefined);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/listings/[id]/views]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
