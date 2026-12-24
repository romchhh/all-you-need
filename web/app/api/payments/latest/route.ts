import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';

/** Most recent payment for the signed-in user (for success-page poll without invoiceId in redirect). */
export async function GET(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const ref = (request.nextUrl.searchParams.get('ref') || '').trim();
    if (ref) {
      const matched = (await prisma.$queryRawUnsafe(
        `SELECT "invoiceId", status, "amountEur"
         FROM "Payment"
         WHERE "userId" = ? AND "webhookData" LIKE ?
         ORDER BY "createdAt" DESC
         LIMIT 1`,
        userId,
        `%"reference":"${ref.replace(/[%_]/g, '')}"%`,
      )) as Array<{ invoiceId: string; status: string; amountEur: number }>;
      const hit = matched[0];
      if (hit) {
        return NextResponse.json({
          invoiceId: hit.invoiceId,
          status: hit.status,
          amountEur: hit.amountEur,
        });
      }
    }

    const rows = (await prisma.$queryRawUnsafe(
      `SELECT "invoiceId", status, "amountEur"
       FROM "Payment"
       WHERE "userId" = ?
       ORDER BY "createdAt" DESC
       LIMIT 1`,
      userId,
    )) as Array<{ invoiceId: string; status: string; amountEur: number }>;

    const row = rows[0];
    if (!row) return NextResponse.json({ invoiceId: null });

    return NextResponse.json({
      invoiceId: row.invoiceId,
      status: row.status,
      amountEur: row.amountEur,
    });
  } catch (error) {
    console.error('[GET /api/payments/latest]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
