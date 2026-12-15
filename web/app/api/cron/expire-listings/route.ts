import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * Expire / auto-renew marketplace listings past expiresAt.
 * Requires CRON_SECRET in production.
 */
function authorize(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== 'production';
  }
  const auth = request.headers.get('authorization') || request.headers.get('x-cron-secret');
  return auth === `Bearer ${secret}` || auth === secret;
}

export async function POST(request: NextRequest) {
  if (!authorize(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const now = new Date();
    const due = await prisma.listing.findMany({
      where: {
        status: { in: ['active', 'approved'] },
        expiresAt: { lt: now },
      },
      select: { id: true, autoRenew: true, userId: true },
      take: 200,
    });

    let renewed = 0;
    let expired = 0;

    for (const row of due) {
      if (row.autoRenew) {
        const next = new Date();
        next.setDate(next.getDate() + 30);
        await prisma.listing.update({
          where: { id: row.id },
          data: { expiresAt: next, updatedAt: now },
        });
        renewed += 1;
      } else {
        await prisma.listing.update({
          where: { id: row.id },
          data: { status: 'expired', updatedAt: now },
        });
        expired += 1;
      }
    }

    return NextResponse.json({ ok: true, renewed, expired, scanned: due.length });
  } catch (error) {
    console.error('[cron/expire-listings]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
