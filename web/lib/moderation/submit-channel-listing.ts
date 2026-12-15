/**
 * Notify Telegram moderation group about a web-created channel (TelegramListing) ad.
 */

import { prisma } from '@/lib/prisma';

const MODERATION_GROUP_ID = (process.env.MODERATION_GROUP_ID || '')
  .trim()
  .replace(/^["']|["']$/g, '');
const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || process.env.TOKEN || '').trim();

function parseImages(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === 'string' && !!v.trim());
  }
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw.trim());
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === 'string' && !!v.trim());
    }
  } catch {
    /* ignore */
  }
  return raw.trim() ? [raw.trim()] : [];
}

function absoluteImageUrl(img: string): string {
  if (img.startsWith('http://') || img.startsWith('https://')) return img;
  const base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.WEBAPP_URL ||
    process.env.NEXTAUTH_URL ||
    'http://localhost:3005';
  const path = img.startsWith('/') ? img : `/${img}`;
  return `${base.replace(/\/$/, '')}${path}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function submitChannelListingToModeration(listingId: number): Promise<boolean> {
  if (!BOT_TOKEN || !MODERATION_GROUP_ID) {
    console.warn('[submitChannelListingToModeration] Missing BOT_TOKEN or MODERATION_GROUP_ID');
    return false;
  }

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT tl.id, tl.title, tl.description, tl.price, tl.currency, tl.category, tl.subcategory,
            tl.location, tl.images, tl."publicationTariff", tl."createdAt",
            u.username, u."firstName", u."lastName", u.email
     FROM "TelegramListing" tl
     JOIN "User" u ON u.id = tl."userId"
     WHERE tl.id = ?`,
    listingId,
  )) as Array<{
    id: number;
    title: string;
    description: string;
    price: number;
    currency: string | null;
    category: string;
    subcategory: string | null;
    location: string | null;
    images: string;
    publicationTariff: string | null;
    createdAt: Date | string;
    username: string | null;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  }>;

  const row = rows[0];
  if (!row) return false;

  const seller =
    `${row.firstName || ''} ${row.lastName || ''}`.trim() ||
    row.username ||
    row.email ||
    'Unknown';
  const text =
    `<b>📡 Канал (web)</b>\n` +
    `<b>${escapeHtml(row.title)}</b>\n` +
    `${escapeHtml((row.description || '').slice(0, 500))}\n` +
    `💰 ${row.price} ${row.currency || 'EUR'}\n` +
    `📂 ${escapeHtml(row.category)}${row.subcategory ? ` / ${escapeHtml(row.subcategory)}` : ''}\n` +
    `📍 ${escapeHtml(row.location || '—')}\n` +
    `🎟 ${escapeHtml(row.publicationTariff || 'standard')}\n` +
    `👤 ${escapeHtml(seller)}\n` +
    `ID: ${row.id}`;

  const images = parseImages(row.images).map(absoluteImageUrl).slice(0, 10);

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: '✅ Approve', callback_data: `mod_approve_telegram_${row.id}` },
        { text: '❌ Reject', callback_data: `mod_reject_telegram_${row.id}` },
      ],
    ],
  };

  try {
    if (images.length === 0) {
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: MODERATION_GROUP_ID,
          text,
          parse_mode: 'HTML',
          reply_markup: replyMarkup,
        }),
      });
    } else if (images.length === 1) {
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: MODERATION_GROUP_ID,
          photo: images[0],
          caption: text.slice(0, 1024),
          parse_mode: 'HTML',
          reply_markup: replyMarkup,
        }),
      });
    } else {
      const media = images.slice(0, 10).map((url, i) => ({
        type: 'photo',
        media: url,
        ...(i === 0 ? { caption: text.slice(0, 1024), parse_mode: 'HTML' } : {}),
      }));
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMediaGroup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: MODERATION_GROUP_ID, media }),
      });
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: MODERATION_GROUP_ID,
          text: `Дії для канал-оголошення #${row.id}`,
          reply_markup: replyMarkup,
        }),
      });
    }

    await prisma.$executeRawUnsafe(
      `UPDATE "TelegramListing" SET status = 'pending_moderation', "moderationStatus" = 'pending', "updatedAt" = ? WHERE id = ?`,
      new Date(),
      listingId,
    );
    return true;
  } catch (error) {
    console.error('[submitChannelListingToModeration]', error);
    return false;
  }
}
