import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const published = body.published === true;
    const profile = await prisma.businessProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: { isPublished: published },
    });
    return NextResponse.json({ ok: true, published });
  } catch (error) {
    console.error('[POST /api/business-profile/visibility]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
