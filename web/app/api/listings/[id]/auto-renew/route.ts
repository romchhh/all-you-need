import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const listingId = Number((await params).id);
    const body = await request.json();
    const autoRenew = !!body.autoRenew;

    const listing = await prisma.listing.findFirst({
      where: { id: listingId, userId, status: { in: ['active', 'approved'] } },
      select: { id: true },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found or not active' }, { status: 404 });
    }

    await prisma.listing.update({
      where: { id: listingId },
      data: { autoRenew },
    });

    return NextResponse.json({ success: true, autoRenew });
  } catch (error) {
    console.error('[POST /api/listings/[id]/auto-renew]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
