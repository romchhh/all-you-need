/**
 * Send a marketplace Listing (created on the website) to the Telegram moderation group.
 * Uses the same approve/reject callback prefix as Mini App (`marketplace`) so bot handlers work.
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
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string' && !!v.trim());
      }
    } catch {
      /* fall through */
    }
  }
  return trimmed ? [trimmed] : [];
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

function formatText(row: {
  id: number;
  title: string;
  description: string;
  price: string;
  currency: string | null;
  category: string;
  subcategory: string | null;
  location: string;
  profileType: string | null;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  businessName: string | null;
  createdAt: Date | string;
}, isEdit?: boolean): string {
  const sellerName =
    `${row.firstName || ''} ${row.lastName || ''}`.trim() ||
    row.username ||
    row.email ||
    'Невідомий';
  const sellerInfo = row.username ? `@${row.username} (${sellerName})` : sellerName;
  const priceText = `${row.price || '0'} ${row.currency || 'EUR'}`;
  const categoryText = row.subcategory
    ? `${row.category} / ${row.subcategory}`
    : row.category || 'Не вказано';
  const created =
    row.createdAt instanceof Date
      ? row.createdAt.toLocaleString('uk-UA')
      : String(row.createdAt);
  const adminBase =
    process.env.WEBAPP_URL || process.env.NEXT_PUBLIC_BASE_URL || 'https://tradegrnd.com';
  const editNote = isEdit
    ? '\n\n⚠️ <b>ОГОЛОШЕННЯ ОНОВЛЕНО</b> - потрібна повторна модерація'
    : '';
  const isBusiness = row.profileType === 'business';
  const titleLabel = isBusiness ? 'Бізнес-оголошення на модерацію' : 'Оголошення на модерацію';
  const businessBlock =
    isBusiness && row.businessName
      ? `\n\n🏢 <b>Бізнес:</b> ${escapeHtml(row.businessName)}`
      : isBusiness
        ? '\n\n🏢 <b>Бізнес-оголошення</b>'
        : '';

  return `💻 <b>${titleLabel}</b> #${row.id}${editNote}

📌 <b>Назва:</b> ${escapeHtml(row.title || 'Без назви')}

📄 <b>Опис:</b>
${escapeHtml(row.description || 'Без опису')}

💰 <b>Ціна:</b> ${escapeHtml(priceText)}
📂 <b>Категорія:</b> ${escapeHtml(categoryText)}
📍 <b>Розташування:</b> ${escapeHtml(row.location || 'Не вказано')}

👤 <b>Продавець:</b> ${escapeHtml(sellerInfo)}
📅 <b>Створено:</b> ${escapeHtml(created)}${businessBlock}

<i>Джерело: Сайт (web.tradegrnd.com)</i>

🔗 <a href="${adminBase.replace(/\/$/, '')}/admin/listings/${row.id}">Переглянути в адмінці</a>`;
}

async function sendTelegramJson(method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error(`[web moderation] Telegram ${method} failed:`, text);
    return false;
  }
  return true;
}

/**
 * Mark pending + notify Telegram moderation group.
 * Does not throw on Telegram failure (listing stays pending in admin).
 */
export async function submitWebListingToModeration(
  listingId: number,
  isEdit = false,
): Promise<boolean> {
  if (!MODERATION_GROUP_ID || !BOT_TOKEN) {
    console.warn(
      '[web moderation] MODERATION_GROUP_ID or TELEGRAM_BOT_TOKEN missing — skip Telegram notify',
    );
    return false;
  }

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: {
      id: true,
      title: true,
      description: true,
      price: true,
      currency: true,
      category: true,
      subcategory: true,
      location: true,
      images: true,
      profileType: true,
      createdAt: true,
      user: {
        select: {
          username: true,
          firstName: true,
          lastName: true,
          email: true,
          businessProfile: { select: { businessName: true } },
        },
      },
    },
  });

  if (!listing) {
    console.error('[web moderation] Listing not found:', listingId);
    return false;
  }

  await prisma.listing.update({
    where: { id: listingId },
    data: { status: 'pending_moderation', moderationStatus: 'pending' },
  });

  const row = {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    price: listing.price,
    currency: listing.currency,
    category: listing.category,
    subcategory: listing.subcategory,
    location: listing.location,
    profileType: listing.profileType,
    username: listing.user.username,
    firstName: listing.user.firstName,
    lastName: listing.user.lastName,
    email: listing.user.email,
    businessName: listing.user.businessProfile?.businessName || null,
    createdAt: listing.createdAt,
  };

  const images = parseImages(listing.images).slice(0, 10);
  const text = formatText(row, isEdit);
  const keyboard = {
    inline_keyboard: [
      [
        { text: '✅ Схвалити', callback_data: `mod_approve_marketplace_${listingId}` },
        { text: '❌ Відхилити', callback_data: `mod_reject_marketplace_${listingId}` },
      ],
    ],
  };

  let mediaSent = false;
  if (images.length > 0) {
    try {
      const media = images.slice(0, 10).map((img, i) => ({
        type: 'photo' as const,
        media: absoluteImageUrl(img),
        caption: i === 0 ? text.slice(0, 1024) : undefined,
        parse_mode: i === 0 ? ('HTML' as const) : undefined,
      }));
      mediaSent = await sendTelegramJson('sendMediaGroup', {
        chat_id: MODERATION_GROUP_ID,
        media,
      });
    } catch (err) {
      console.error('[web moderation] sendMediaGroup error:', err);
    }
  }

  if (!mediaSent) {
    await sendTelegramJson('sendMessage', {
      chat_id: MODERATION_GROUP_ID,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
  }

  await sendTelegramJson('sendMessage', {
    chat_id: MODERATION_GROUP_ID,
    text: `🔔 <b>Оголошення #${listingId}</b> (сайт)\n\nОберіть дію:`,
    parse_mode: 'HTML',
    reply_markup: keyboard,
  });

  console.log('[web moderation] Sent listing to moderation group:', listingId);
  return true;
}
