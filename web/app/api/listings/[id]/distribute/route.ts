import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId, getSessionUser } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';
import { parseImageList, toPublicUrl } from '@/lib/media';
import { listingHref } from '@/lib/urls';
import { absoluteUrl } from '@/lib/seo';
import { ensureShareChatTables } from '@/lib/ensure-runtime-tables';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const lang = await getRequestLang();
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await ensureShareChatTables();
    const listingId = Number((await params).id);
    const listing = await prisma.listing.findFirst({
      where: { id: listingId, userId },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        currency: true,
        status: true,
        images: true,
        optimizedImages: true,
        location: true,
      },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (listing.status !== 'active' && listing.status !== 'approved') {
      return NextResponse.json(
        { error: apiError(lang, 'Оголошення ще не опубліковане', 'Объявление ещё не опубликовано') },
        { status: 400 },
      );
    }

    const user = await getSessionUser();
    if (!user?.telegramId) {
      return NextResponse.json(
        {
          error: apiError(
            lang,
            'Підключіть Telegram, щоб надіслати оголошення собі в бот.',
            'Подключите Telegram, чтобы отправить объявление себе в бот.',
          ),
          needsTelegram: true,
        },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const catalogChatIds = Array.isArray(body.catalogChatIds)
      ? body.catalogChatIds.map((v: unknown) => Number(v)).filter((n: number) => Number.isFinite(n))
      : [];
    const customChatIds = Array.isArray(body.customChatIds)
      ? body.customChatIds.map((v: unknown) => Number(v)).filter((n: number) => Number.isFinite(n))
      : [];

    const photos = (parseImageList(listing.optimizedImages).length
      ? parseImageList(listing.optimizedImages)
      : parseImageList(listing.images)
    )
      .map((p) => toPublicUrl(p, { absolute: true }))
      .filter((u): u is string => !!u)
      .slice(0, 10);

    const url = absoluteUrl(listingHref(listing.id, listing.title));
    const chatText =
      lang === 'ru'
        ? `${listing.title}\n\n${listing.description}\n\nЦена: ${listing.price} ${listing.currency || 'EUR'}\n${listing.location}\n${url}`
        : `${listing.title}\n\n${listing.description}\n\nЦіна: ${listing.price} ${listing.currency || 'EUR'}\n${listing.location}\n${url}`;

    const token = (process.env.TELEGRAM_BOT_TOKEN || process.env.TOKEN || '').trim();
    if (!token) {
      return NextResponse.json(
        { error: apiError(lang, 'Бот тимчасово недоступний', 'Бот временно недоступен') },
        { status: 502 },
      );
    }

    const chatId = String(user.telegramId);
    const caption = escapeHtml(chatText).slice(0, 1024);
    let sent = false;
    if (photos.length === 1) {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, photo: photos[0], caption, parse_mode: 'HTML' }),
      });
      sent = res.ok;
    } else if (photos.length > 1) {
      const media = photos.map((photo, index) => ({
        type: 'photo',
        media: photo,
        ...(index === 0 ? { caption, parse_mode: 'HTML' } : {}),
      }));
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMediaGroup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, media }),
      });
      sent = res.ok;
    }
    if (!sent) {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: caption, parse_mode: 'HTML' }),
      });
      sent = res.ok;
    }
    if (!sent) {
      return NextResponse.json(
        { error: apiError(lang, 'Не вдалося надіслати в Telegram', 'Не удалось отправить в Telegram') },
        { status: 502 },
      );
    }

    const groupLines: string[] = [];
    if (catalogChatIds.length) {
      const cats = await prisma.shareChatCatalog.findMany({
        where: { id: { in: catalogChatIds } },
        select: { title: true, inviteLink: true },
      });
      for (const c of cats) {
        groupLines.push(`• ${escapeHtml(c.title)}${c.inviteLink ? ` — ${escapeHtml(c.inviteLink)}` : ''}`);
      }
    }
    if (customChatIds.length) {
      const customs = await prisma.userShareChat.findMany({
        where: { userId, id: { in: customChatIds } },
        select: { title: true, inviteLink: true },
      });
      for (const c of customs) {
        groupLines.push(`• ${escapeHtml(c.title)}${c.inviteLink ? ` — ${escapeHtml(c.inviteLink)}` : ''}`);
      }
    }
    if (groupLines.length) {
      const header =
        lang === 'ru'
          ? `📋 <b>Группы для публикации</b>\n\nОткройте чат и перешлите объявление:\n\n${groupLines.join('\n')}`
          : `📋 <b>Групи для публікації</b>\n\nВідкрийте чат і перешліть оголошення:\n\n${groupLines.join('\n')}`;
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: header,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      });
      await prisma.shareDistributionLog.create({
        data: {
          listingId,
          userId,
          chatText,
          catalogChatIds: JSON.stringify(catalogChatIds),
          customChatIds: JSON.stringify(customChatIds),
        },
      }).catch(() => undefined);
    }

    return NextResponse.json({ ok: true, groups: groupLines.length });
  } catch (error) {
    console.error('[POST /api/listings/:id/distribute]', error);
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося поширити оголошення', 'Не удалось распространить объявление') },
      { status: 500 },
    );
  }
}
