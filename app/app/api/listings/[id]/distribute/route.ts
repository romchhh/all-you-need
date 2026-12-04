import { NextRequest, NextResponse } from 'next/server';
import { prisma, executeWithRetry } from '@/lib/prisma';
import { findUserByTelegramId } from '@/utils/userHelpers';
import { trackUserActivity } from '@/utils/trackActivity';
import { sendTelegramMessage } from '@/lib/telegram/telegramNotifications';
import { ensureShareChatTables } from '@/lib/share/shareChatTables';
import { findParserShareGroup } from '@/lib/share/parserShareGroups';
import { resolveListingSharePhotoUrls } from '@/lib/share/listingSharePhotos';
import { rawRowGet, sqlNow } from '@/lib/dbSql';

export const dynamic = 'force-dynamic';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function fetchGroupLines(
  userId: number,
  catalogChatIds: number[],
  customChatIds: number[],
  parserGroupKeys: string[]
): Promise<string[]> {
  const groupLines: string[] = [];
  for (const key of parserGroupKeys) {
    const g = findParserShareGroup(key);
    if (g) {
      groupLines.push(`• ${escapeHtml(g.title)} — ${escapeHtml(g.inviteLink)}`);
    }
  }
  if (catalogChatIds.length > 0) {
    const cats = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT id, title, inviteLink FROM ShareChatCatalog WHERE id IN (${catalogChatIds.map(() => '?').join(',')})`,
        ...catalogChatIds
      )
    )) as Array<Record<string, unknown>>;
    for (const c of cats) {
      const title = String(rawRowGet(c, 'title') || '');
      const invite = rawRowGet(c, 'inviteLink');
      groupLines.push(`• ${escapeHtml(title)}${invite ? ` — ${escapeHtml(String(invite))}` : ''}`);
    }
  }
  if (customChatIds.length > 0) {
    const customs = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT id, title, inviteLink FROM UserShareChat WHERE userId = ? AND id IN (${customChatIds.map(() => '?').join(',')})`,
        userId,
        ...customChatIds
      )
    )) as Array<Record<string, unknown>>;
    for (const c of customs) {
      const title = String(rawRowGet(c, 'title') || '');
      const invite = rawRowGet(c, 'inviteLink');
      groupLines.push(`• ${escapeHtml(title)}${invite ? ` — ${escapeHtml(String(invite))}` : ''}`);
    }
  }
  return groupLines;
}

async function sendPhotoCaption(
  chatId: number | string,
  photoUrls: string[],
  caption: string
): Promise<boolean> {
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const photos = photoUrls.filter(Boolean).slice(0, 10);
  if (!BOT_TOKEN || photos.length === 0) {
    return sendTelegramMessage(chatId, caption, { disable_web_page_preview: true });
  }
  try {
    if (photos.length === 1) {
      const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          photo: photos[0],
          caption: caption.slice(0, 1024),
          parse_mode: 'HTML',
        }),
      });
      if (!response.ok) {
        // URL може бути недоступним для Telegram — відправляємо текст окремо
        const err = await response.text().catch(() => '');
        console.error('[distribute sendPhoto]', response.status, err.slice(0, 200));
        return sendTelegramMessage(chatId, caption, {
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        });
      }
      return true;
    }

    const media = photos.map((url, index) => ({
      type: 'photo',
      media: url,
      ...(index === 0
        ? { caption: caption.slice(0, 1024), parse_mode: 'HTML' }
        : {}),
    }));
    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMediaGroup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, media }),
    });
    if (!response.ok) {
      return sendPhotoCaption(chatId, [photos[0]], caption);
    }
    return true;
  } catch {
    return sendTelegramMessage(chatId, caption, {
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await trackUserActivity(request);
    const { id } = await context.params;
    const listingId = parseInt(id, 10);
    if (!Number.isFinite(listingId)) {
      return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
    }

    const body = await request.json();
    const telegramId = body.telegramId != null ? String(body.telegramId).trim() : '';
    const chatText = String(body.chatText || '').trim();
    const mode = body.mode === 'groups' ? 'groups' : 'bot';
    const catalogChatIds = Array.isArray(body.catalogChatIds)
      ? body.catalogChatIds.map((v: unknown) => parseInt(String(v), 10)).filter(Number.isFinite)
      : [];
    const customChatIds = Array.isArray(body.customChatIds)
      ? body.customChatIds.map((v: unknown) => parseInt(String(v), 10)).filter(Number.isFinite)
      : [];
    const parserGroupKeys = Array.isArray(body.parserGroupKeys)
      ? body.parserGroupKeys.map((v: unknown) => String(v).trim()).filter(Boolean)
      : [];

    if (!telegramId || !chatText) {
      return NextResponse.json({ error: 'telegramId and chatText required' }, { status: 400 });
    }

    const user = await findUserByTelegramId(telegramId);
    if (!user) {
      return NextResponse.json({ error: 'user_not_found' }, { status: 404 });
    }

    const rows = (await executeWithRetry(() =>
      prisma.$queryRawUnsafe(
        `SELECT id, userId, title, status, images, optimizedImages FROM Listing WHERE id = ?`,
        listingId
      )
    )) as Array<{
      id: number;
      userId: number;
      title: string;
      status: string;
      images: string;
      optimizedImages: string | null;
    }>;

    const listing = rows[0];
    if (!listing || listing.userId !== user.id) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    if (listing.status !== 'active') {
      return NextResponse.json({ error: 'not_active' }, { status: 400 });
    }

    const photoUrls = resolveListingSharePhotoUrls({
      imagesJson: listing.images,
      optimizedImagesJson: listing.optimizedImages,
      requestedPaths: body.photoPaths,
      requestedIndexes: body.photoIndexes,
    });

    const lang = body.lang === 'ru' ? 'ru' : 'uk';
    const hasGroups =
      catalogChatIds.length > 0 || customChatIds.length > 0 || parserGroupKeys.length > 0;

    if (mode === 'bot' && hasGroups) {
      await ensureShareChatTables();
    }

    const forwardHint = hasGroups
      ? lang === 'ru'
        ? '\n\nПерешлите это сообщение в выбранные группы (список — отдельным сообщением ниже).'
        : '\n\nПерешліть це повідомлення в обрані групи (список — окремим повідомленням нижче).'
      : lang === 'ru'
        ? '\n\nПерешлите это сообщение в нужные чаты.'
        : '\n\nПерешліть це повідомлення в потрібні чати.';

    if (mode === 'groups' && !hasGroups) {
      return NextResponse.json({ error: 'no_groups_selected' }, { status: 400 });
    }

    // Без <pre> — інакше моноширинний «дивний» текст у боті
    const listingPayload = `${escapeHtml(chatText)}${escapeHtml(forwardHint)}`;

    const okListing = await sendPhotoCaption(telegramId, photoUrls, listingPayload);
    if (!okListing) {
      return NextResponse.json({ error: 'telegram_failed' }, { status: 502 });
    }

    if (hasGroups) {
      await ensureShareChatTables();
      const groupLines = await fetchGroupLines(user.id, catalogChatIds, customChatIds, parserGroupKeys);
      const safeTitle = escapeHtml(String(listing.title || ''));
      const groupsHeader =
        lang === 'ru'
          ? `📋 <b>Группы для публикации</b> («${safeTitle}»)\n\nОткройте чат и перешлите объявление из сообщения выше:\n\n${groupLines.join('\n')}`
          : `📋 <b>Групи для публікації</b> («${safeTitle}»)\n\nВідкрийте чат і перешліть оголошення з повідомлення вище:\n\n${groupLines.join('\n')}`;

      const okGroups = await sendTelegramMessage(telegramId, groupsHeader, {
        disable_web_page_preview: true,
      });
      if (!okGroups) {
        return NextResponse.json({ error: 'telegram_groups_failed' }, { status: 502 });
      }

      await executeWithRetry(() =>
        prisma.$executeRawUnsafe(
          `INSERT INTO ShareDistributionLog (listingId, userId, chatText, catalogChatIds, customChatIds, createdAt)
           VALUES (?, ?, ?, ?, ?, ${sqlNow()})`,
          listingId,
          user.id,
          chatText,
          JSON.stringify(catalogChatIds),
          JSON.stringify(customChatIds)
        )
      ).catch(() => undefined);
    }

    if (mode === 'bot') {
      return NextResponse.json({
        success: true,
        mode: 'bot',
        groups: hasGroups ? catalogChatIds.length + customChatIds.length : 0,
      });
    }

    // legacy mode=groups — те саме, що bot із групами (лише оголошення + список окремо)
    return NextResponse.json({
      success: true,
      mode: 'groups',
      groups: catalogChatIds.length + customChatIds.length,
    });
  } catch (error) {
    console.error('[listings distribute]', error);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
