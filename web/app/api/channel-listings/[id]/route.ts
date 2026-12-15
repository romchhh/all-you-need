import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const id = Number((await params).id);
    const listing = await prisma.telegramListing.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    await prisma.telegramListing.update({
      where: { id },
      data: { status: 'deleted' },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[DELETE channel-listing]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
