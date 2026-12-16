import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';

const BOT =
  process.env.NEXT_PUBLIC_BOT_USERNAME ||
  process.env.TELEGRAM_BOT_USERNAME ||
  'TradeGroundBot';

/**
 * Issue a one-time deep-link token so the user can attach their Telegram
 * identity to this web account via /start weblink_<token> in the bot.
 */
export async function POST() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (user.telegramId) {
      return NextResponse.json({
        ok: true,
        alreadyLinked: true,
        telegramId: String(user.telegramId),
      });
    }

    const identifier = `telegram-link:${userId}`;
    await prisma.emailVerificationToken.deleteMany({ where: { identifier } });

    const token = randomBytes(16).toString('hex');
    const expires = new Date(Date.now() + 30 * 60 * 1000);
    await prisma.emailVerificationToken.create({
      data: { identifier, token, expires },
    });

    const botUser = BOT.replace(/^@/, '');
    const deepLink = `https://t.me/${botUser}?start=weblink_${token}`;

    return NextResponse.json({
      ok: true,
      deepLink,
      expiresAt: expires.toISOString(),
    });
  } catch (error) {
    console.error('[POST /api/auth/link-telegram]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { telegramId: true, username: true },
    });
    return NextResponse.json({
      linked: Boolean(user?.telegramId),
      telegramId: user?.telegramId ? String(user.telegramId) : null,
      username: user?.username || null,
    });
  } catch (error) {
    console.error('[GET /api/auth/link-telegram]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
