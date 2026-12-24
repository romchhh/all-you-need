import { NextRequest, NextResponse } from 'next/server';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { CHANNEL_REFRESH_PRICE } from '@/lib/payments/paymentConstants';
import { deductBalance } from '@/lib/payments/paymentHelpers';
import { createMonobankInvoiceForUser } from '@/lib/payments/monobank';
import { republishChannelListing } from '@/lib/channel-publish';
import { apiError } from '@/lib/api-errors';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = Number((await params).id);
    const body = await request.json().catch(() => ({}));
    const paymentMethod = String(body.paymentMethod || 'direct') as 'balance' | 'direct';
    const lang = body.lang === 'ru' ? 'ru' : 'uk';

    const listing = await prisma.telegramListing.findFirst({
      where: {
        id,
        userId,
        status: { in: ['approved', 'published', 'active'] },
      },
      select: { id: true, title: true, publishedAt: true },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Not found or not published' }, { status: 404 });
    }

    if (listing.publishedAt) {
      const hourAgo = Date.now() - 60 * 60 * 1000;
      if (listing.publishedAt.getTime() > hourAgo) {
        return NextResponse.json(
          {
            error: apiError(
              lang,
              'Оновлення доступне через 1 годину після публікації',
              'Обновление доступно через 1 час после публикации',
            ),
          },
          { status: 400 },
        );
      }
    }

    if (paymentMethod === 'balance') {
      const user = await getSessionUser();
      if (!user || Number(user.balance) < CHANNEL_REFRESH_PRICE) {
        return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
      }
      await deductBalance(userId, CHANNEL_REFRESH_PRICE, `Refresh channel #${id}`);
      const republished = await republishChannelListing(id);
      if (!republished) {
        await prisma.user.update({
          where: { id: userId },
          data: { balance: { increment: CHANNEL_REFRESH_PRICE } },
        });
        return NextResponse.json(
          {
            error: apiError(
              lang,
              'Не вдалося повторно опублікувати в каналі. Кошти повернуто на баланс.',
              'Не удалось повторно опубликовать в канале. Средства возвращены на баланс.',
            ),
          },
          { status: 502 },
        );
      }
      return NextResponse.json({ ok: true, paid: true, republished: true });
    }

    const invoice = await createMonobankInvoiceForUser({
      userId,
      amount: CHANNEL_REFRESH_PRICE,
      type: 'refresh',
      channelListingId: id,
      description: `Refresh: ${(listing.title || '').slice(0, 40)}`,
      lang,
    });

    await prisma.telegramListing.update({
      where: { id },
      data: {
        paymentStatus: 'pending_invoice',
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      ok: true,
      paymentRequired: true,
      pageUrl: invoice.pageUrl,
      invoiceId: invoice.invoiceId,
      amount: CHANNEL_REFRESH_PRICE,
    });
  } catch (error) {
    console.error('[POST channel refresh]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed' },
      { status: 500 },
    );
  }
}
