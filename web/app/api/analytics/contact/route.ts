import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const entityType = body.entityType === 'business_profile' ? 'business_profile' : 'listing';
    const entityId = Number(body.entityId);
    if (!Number.isFinite(entityId) || entityId <= 0) {
      return NextResponse.json({ error: 'Invalid entity' }, { status: 400 });
    }
    const userId = await requireSessionUserId();
    await prisma.$executeRawUnsafe(
      `INSERT INTO "AnalyticsEvent" ("eventName", "entityType", "entityId", "userId", "createdAt")
       VALUES (?, ?, ?, ?, NOW())`,
      'contact_seller',
      entityType,
      String(entityId),
      userId,
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/analytics/contact]', error);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
