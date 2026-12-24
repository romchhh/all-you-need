/**
 * Republish a paid Telegram channel listing from the website.
 * Mirrors bot refresh: delete old channel posts, publish again, store message ids.
 */

import { prisma } from '@/lib/prisma';
import { toAppPath } from '@/lib/media';
import { channelRegionFromLocation } from '@/lib/channel-region';

const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || process.env.TOKEN || '').trim();

function parseJsonList(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map(String).filter(Boolean);
      }
    } catch {
      /* fall through */
    }
  }
  return [trimmed];
}

function parseTariffs(raw: string | null | undefined): string[] {
  if (!raw) return ['standard'];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length) return parsed.map(String);
    } catch {
      /* fall through */
    }
  }
  return trimmed.split(',').map((t) => t.trim()).filter(Boolean);
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function channelIdForRegion(region: string): string | null {
  if (region === 'other_germany') {
    return (process.env.TRADE_GERMANY_CHANNEL_ID || '').trim() || null;
  }
  return (process.env.TRADE_CHANNEL_ID || '').trim() || null;
}

async function telegramJson(method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: { message_id?: number } | Array<{ message_id?: number }>;
    description?: string;
  };
  return { ok: res.ok && data.ok !== false, data };
}

async function loadImageBuffer(image: string): Promise<Buffer | null> {
  const path = toAppPath(image) || image;
  try {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      const res = await fetch(path);
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    }
    const { readFile } = await import('fs/promises');
    const { join } = await import('path');
    const rel = path.replace(/^\/+/, '');
    const candidates = [
      join(process.cwd(), 'public', rel),
      join(process.cwd(), '..', 'app', 'public', rel),
    ];
    for (const abs of candidates) {
      try {
        return await readFile(abs);
      } catch {
        /* try next */
      }
    }
  } catch (error) {
    console.error('[channel-publish] image load failed', error);
  }
  return null;
}

async function sendPhoto(chatId: string, photo: string | Buffer, caption: string) {
  if (typeof photo === 'string') {
    return telegramJson('sendPhoto', {
      chat_id: chatId,
      photo,
      caption,
      parse_mode: 'HTML',
    });
  }
  const boundary = `----TG${Date.now()}`;
  const parts: Buffer[] = [];
  const field = (name: string, value: string) => {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
  };
  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="photo"; filename="image.webp"\r\nContent-Type: image/webp\r\n\r\n`,
    ),
  );
  parts.push(photo);
  parts.push(Buffer.from('\r\n'));
  field('chat_id', chatId);
  field('caption', caption);
  field('parse_mode', 'HTML');
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  const body = Buffer.concat(parts);
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: { message_id?: number };
  };
  return { ok: res.ok && data.ok !== false, data };
}

async function deleteChannelMessages(chatId: string, rawIds: string | null) {
  if (!rawIds || rawIds.startsWith('invoice:')) return;
  const ids = parseJsonList(rawIds)
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id) && id > 0);
  for (const messageId of ids) {
    await telegramJson('deleteMessage', { chat_id: chatId, message_id: messageId }).catch(() => null);
  }
}

export async function republishChannelListing(listingId: number): Promise<boolean> {
  if (!BOT_TOKEN) {
    console.warn('[channel-publish] TELEGRAM_BOT_TOKEN missing');
    return false;
  }

  const rows = (await prisma
    .$queryRawUnsafe(
      `SELECT id, title, description, price, currency, category, subcategory, condition,
            location, images, "publicationTariff", "channelMessageId", region
     FROM "TelegramListing" WHERE id = ?`,
      listingId,
    )
    .catch(() =>
      prisma.$queryRawUnsafe(
        `SELECT id, title, description, price, currency, category, subcategory, condition,
            location, images, "publicationTariff", "channelMessageId"
     FROM "TelegramListing" WHERE id = ?`,
        listingId,
      ),
    )) as Array<{
    id: number;
    title: string;
    description: string;
    price: number;
    currency: string | null;
    category: string;
    subcategory: string | null;
    condition: string | null;
    location: string | null;
    images: string;
    publicationTariff: string | null;
    channelMessageId: string | null;
    region?: string | null;
  }>;
  const listing = rows[0];
  if (!listing) return false;

  const region = listing.region || channelRegionFromLocation(listing.location);
  const chatId = channelIdForRegion(region);
  if (!chatId) {
    console.warn('[channel-publish] channel id missing for region', region);
    return false;
  }

  await deleteChannelMessages(chatId, listing.channelMessageId);

  const tariffs = parseTariffs(listing.publicationTariff);
  const prefix = tariffs.includes('highlighted') ? '⭐ ' : tariffs.includes('story') ? '📸 ' : '📌 ';
  const categoryText = listing.subcategory
    ? `${listing.category} / ${listing.subcategory}`
    : listing.category;
  const text =
    `${prefix}<b>${escapeHtml(listing.title || '')}</b>\n\n` +
    `📄 ${escapeHtml(listing.description || '')}\n\n` +
    `💰 <b>Цена:</b> ${listing.price} ${listing.currency || 'EUR'}\n` +
    `📂 <b>Категория:</b> ${escapeHtml(categoryText)}\n` +
    `📍 <b>Локация:</b> ${escapeHtml(listing.location || '')}`;

  const images = parseJsonList(listing.images).slice(0, 10);
  const messageIds: number[] = [];

  if (images.length === 0) {
    const sent = await telegramJson('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    });
    const id = !Array.isArray(sent.data.result) ? sent.data.result?.message_id : undefined;
    if (id) messageIds.push(id);
  } else {
    for (let i = 0; i < images.length; i += 1) {
      const img = images[i];
      const caption = i === 0 ? text : '';
      const isFileId = !img.startsWith('http') && !img.startsWith('/') && !img.includes('/');
      const sent = isFileId
        ? await sendPhoto(chatId, img, caption)
        : await (async () => {
            const buffer = await loadImageBuffer(img);
            if (buffer) return sendPhoto(chatId, buffer, caption);
            return sendPhoto(chatId, img, caption);
          })();
      const id = !Array.isArray(sent.data.result) ? sent.data.result?.message_id : undefined;
      if (id) messageIds.push(id);
    }
  }

  if (messageIds.length === 0) return false;

  if (tariffs.includes('pinned_12h') || tariffs.includes('pinned_24h') || tariffs.includes('pinned')) {
    await telegramJson('pinChatMessage', {
      chat_id: chatId,
      message_id: messageIds[0],
    }).catch(() => null);
  }

  const now = new Date();
  await prisma.$executeRawUnsafe(
    `UPDATE "TelegramListing"
     SET "channelMessageId" = ?, "publishedAt" = ?, "updatedAt" = ?, status = 'published', "paymentStatus" = 'paid'
     WHERE id = ?`,
    JSON.stringify(messageIds),
    now,
    now,
    listingId,
  );
  return true;
}
