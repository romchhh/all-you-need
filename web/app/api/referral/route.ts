import { NextResponse } from 'next/server';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { telegramUrl } from '@/lib/site';

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await getSessionUser();
    if (!user?.telegramId) {
      return NextResponse.json({
        linked: false,
        link: null,
        stats: { total_referrals: 0, paid_referrals: 0, total_reward: 0 },
      });
    }

    const telegramId = String(user.telegramId);
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT
         COUNT(*) as total_referrals,
         COALESCE(SUM(CASE WHEN reward_paid = 1 THEN 1 ELSE 0 END), 0) as paid_referrals
       FROM "Referral"
       WHERE referrer_telegram_id = ?`,
      telegramId,
    ).catch(() => [{ total_referrals: 0, paid_referrals: 0 }])) as Array<{
      total_referrals: unknown;
      paid_referrals: unknown;
    }>;
    const total = Number(rows[0]?.total_referrals || 0);
    const paid = Number(rows[0]?.paid_referrals || 0);
    const base = telegramUrl().replace(/\/$/, '');
    return NextResponse.json({
      linked: true,
      link: `${base}?start=ref_${telegramId}`,
      stats: {
        total_referrals: total,
        paid_referrals: paid,
        total_reward: paid * 1,
      },
    });
  } catch (error) {
    console.error('[GET /api/referral]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
