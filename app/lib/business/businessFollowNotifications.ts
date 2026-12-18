import { prisma, ensureListingApiRawColumns } from '@/lib/prisma';
import { sendTelegramMessage, sendTelegramPhoto } from '@/lib/telegram/telegramNotifications';
import { getUserLanguage } from '@/utils/userHelpers';
import { buildListingImageUrl } from '@/lib/listings/imageUrl';
import { getListingMiniAppLink, getUserProfileMiniAppLink } from '@/utils/botLinks';
import { getCurrencySymbol } from '@/utils/currency';
import { listingCityKeyFromLocation } from '@/lib/city/cityNormalization';
import { nowSQLite } from '@/utils/dateHelpers';
import { isBusinessProfilePubliclyVisible } from '@/lib/businessCabinetState';

function parseImageList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function absoluteListingPhoto(path: string): string {
  const built = buildListingImageUrl(path);
  if (!built) return '';
  if (built.startsWith('http://') || built.startsWith('https://')) return built;
  const base = (process.env.WEBAPP_URL || process.env.NEXT_PUBLIC_BASE_URL || '').replace(/\/$/, '');
  if (!base) return '';
  return `${base}${built.startsWith('/') ? built : `/${built}`}`;
}

function escapeHtmlTelegram(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatPriceLine(params: {
  price?: string | null;
  currency?: string | null;
  isFree?: boolean | number | null;
  lang: 'ru' | 'uk';
}): string {
  if (params.isFree === true || params.isFree === 1) {
    return params.lang === 'ru' ? 'Бесплатно' : 'Безкоштовно';
  }
  const raw = String(params.price || '').trim();
  if (!raw) return '—';
  const lower = raw.toLowerCase();
  if (lower === 'free' || raw === 'Безкоштовно' || raw === 'Бесплатно') {
    return params.lang === 'ru' ? 'Бесплатно' : 'Безкоштовно';
  }
  if (raw === 'Договірна' || raw === 'Договорная' || lower === 'negotiable') {
    return params.lang === 'ru' ? 'Договорная' : 'Договірна';
  }
  const symbol = getCurrencySymbol((params.currency as 'UAH' | 'EUR' | 'USD') || 'EUR');
  return `${raw}${symbol}`;
}

async function firstListingPhotoUrl(listingId: number): Promise<string> {
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT images, optimizedImages FROM Listing WHERE id = ?`,
    listingId,
  )) as Array<{ images: string | null; optimizedImages: string | null }>;
  const row = rows[0];
  if (!row) return '';
  const candidates = [...parseImageList(row.optimizedImages), ...parseImageList(row.images)];
  for (const path of candidates) {
    const url = absoluteListingPhoto(path);
    if (url) return url;
  }
  return '';
}

/** Атомарно «займає» право на разове сповіщення підписникам (редагування / презалив не повторюють). */
async function claimBusinessFollowNotify(listingId: number): Promise<boolean> {
  await ensureListingApiRawColumns();
  const stamp = nowSQLite();
  const result = await prisma.$executeRawUnsafe(
    `UPDATE Listing
     SET "businessFollowersNotifiedAt" = ?
     WHERE id = ? AND "businessFollowersNotifiedAt" IS NULL`,
    stamp,
    listingId,
  );
  return Number(result) > 0;
}

/** Якщо жодна відправка не вдалася — знімаємо claim, щоб cron міг повторити. */
async function releaseBusinessFollowNotify(listingId: number): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(
      `UPDATE Listing SET "businessFollowersNotifiedAt" = NULL WHERE id = ?`,
      listingId,
    );
  } catch (err) {
    console.error('[BusinessFollow notify] release failed', listingId, err);
  }
}

async function sendFollowerNotice(
  telegramId: string,
  photoUrl: string,
  message: string,
  options: {
    disable_web_page_preview: true;
    reply_markup: { inline_keyboard: Array<Array<{ text: string; url: string }>> };
  },
): Promise<boolean> {
  if (photoUrl) {
    const photoOk = await sendTelegramPhoto(telegramId, photoUrl, message, options);
    if (photoOk) return true;
    // Bad CDN / Telegram photo reject — still deliver text + buttons.
  }
  return sendTelegramMessage(telegramId, message, options);
}

/**
 * Сповіщає підписників Business-профілю про нове активне оголошення (profileType=business).
 * Лише один раз на оголошення — не при редагуванні / презаливі.
 */
export async function notifyBusinessFollowersOfNewListing(params: {
  listingId: number;
  userId: number;
  title: string;
  profileType?: string | null;
  status?: string | null;
  price?: string | null;
  currency?: string | null;
  isFree?: boolean | number | null;
  location?: string | null;
}): Promise<{ notified: number; skipped: string; followers?: number }> {
  const profileType = String(params.profileType || 'personal').toLowerCase();
  if (profileType !== 'business') {
    return { notified: 0, skipped: 'not_business_listing' };
  }

  if (params.status != null && String(params.status) !== 'active') {
    return { notified: 0, skipped: 'listing_not_active' };
  }

  const profile = await prisma.businessProfile.findUnique({
    where: { userId: params.userId },
    select: {
      id: true,
      businessName: true,
      isPublished: true,
      subscriptionStatus: true,
      user: { select: { telegramId: true } },
    },
  });

  if (!profile) {
    return { notified: 0, skipped: 'no_business_profile' };
  }
  if (!isBusinessProfilePubliclyVisible(profile)) {
    return { notified: 0, skipped: 'business_not_public' };
  }

  const sellerTelegramId = String(profile.user?.telegramId || '').trim();
  if (!sellerTelegramId) {
    return { notified: 0, skipped: 'no_seller_telegram' };
  }

  const followers = (await prisma.$queryRawUnsafe(
    `SELECT bf."followerUserId" as "followerUserId", CAST(u."telegramId" AS TEXT) as "telegramId"
     FROM "BusinessFollow" bf
     INNER JOIN "User" u ON u.id = bf."followerUserId"
     WHERE bf."businessProfileId" = ?
       AND bf."followerUserId" != ?
       AND COALESCE(u."isActive", 1) = 1
       AND u."telegramId" IS NOT NULL`,
    profile.id,
    params.userId,
  )) as Array<{ followerUserId: number; telegramId: string }>;

  if (followers.length === 0) {
    return { notified: 0, skipped: 'no_followers', followers: 0 };
  }

  const claimed = await claimBusinessFollowNotify(params.listingId);
  if (!claimed) {
    return { notified: 0, skipped: 'already_notified', followers: followers.length };
  }

  const photoUrl = await firstListingPhotoUrl(params.listingId);
  const safeTitle = escapeHtmlTelegram(params.title);
  const safeBiz = escapeHtmlTelegram(profile.businessName || 'Business');
  const cityRaw =
    listingCityKeyFromLocation(String(params.location || '')) ||
    String(params.location || '').trim() ||
    '—';
  const safeCity = escapeHtmlTelegram(cityRaw);
  const openListingUrl = getListingMiniAppLink(params.listingId);
  const openBusinessUrl = getUserProfileMiniAppLink(sellerTelegramId);

  let notified = 0;
  const failedFollowerIds: number[] = [];

  for (const follower of followers) {
    const tid = String(follower.telegramId || '').trim();
    if (!tid) {
      failedFollowerIds.push(follower.followerUserId);
      continue;
    }

    try {
      const lang = (await getUserLanguage(tid)) === 'ru' ? 'ru' : 'uk';
      const priceLabel = escapeHtmlTelegram(
        formatPriceLine({
          price: params.price,
          currency: params.currency,
          isFree: params.isFree,
          lang,
        }),
      );

      // Формат під ТЗ Vayson: заголовок + назва + ціна + місто + пояснення + 2 кнопки.
      const message =
        lang === 'ru'
          ? `🔔 <b>Новое объявление от «${safeBiz}»</b>\n\n` +
            `«${safeTitle}»\n\n` +
            `💶 ${priceLabel}\n` +
            `📍 ${safeCity}\n\n` +
            `Вы подписаны на этот Business-профиль.`
          : `🔔 <b>Нове оголошення від «${safeBiz}»</b>\n\n` +
            `«${safeTitle}»\n\n` +
            `💶 ${priceLabel}\n` +
            `📍 ${safeCity}\n\n` +
            `Ви підписані на цей Business-профіль.`;

      const options = {
        disable_web_page_preview: true as const,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: lang === 'ru' ? 'Открыть объявление' : 'Відкрити оголошення',
                url: openListingUrl,
              },
            ],
            [
              {
                text: lang === 'ru' ? 'Перейти к бизнесу' : 'Перейти до бізнесу',
                url: openBusinessUrl,
              },
            ],
          ],
        },
      };

      const ok = await sendFollowerNotice(tid, photoUrl, message, options);
      if (ok) notified += 1;
      else failedFollowerIds.push(follower.followerUserId);
      await new Promise((r) => setTimeout(r, 40));
    } catch (err) {
      failedFollowerIds.push(follower.followerUserId);
      console.error('[BusinessFollow notify] follower failed', follower.followerUserId, err);
    }
  }

  console.log(
    `[BusinessFollow] listing=${params.listingId} business=${profile.id} followers=${followers.length} notified=${notified}` +
      (failedFollowerIds.length ? ` failed=[${failedFollowerIds.join(',')}]` : ''),
  );

  if (notified === 0) {
    await releaseBusinessFollowNotify(params.listingId);
    return { notified: 0, skipped: 'send_failed', followers: followers.length };
  }

  return {
    notified,
    skipped: failedFollowerIds.length > 0 ? 'partial' : 'ok',
    followers: followers.length,
  };
}

export async function notifyBusinessFollowersForListingId(
  listingId: number,
): Promise<{ notified: number; skipped: string; followers?: number }> {
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT id, "userId", title, price, currency, "isFree", location,
            COALESCE("profileType", 'personal') as "profileType", status
     FROM "Listing" WHERE id = ?`,
    listingId,
  )) as Array<{
    id: number;
    userId: number;
    title: string;
    price: string | null;
    currency: string | null;
    isFree: boolean | number | null;
    location: string | null;
    profileType: string;
    status: string;
  }>;

  const listing = rows[0];
  if (!listing) return { notified: 0, skipped: 'listing_not_found' };
  if (String(listing.status) !== 'active') {
    return { notified: 0, skipped: 'listing_not_active' };
  }

  return notifyBusinessFollowersOfNewListing({
    listingId: listing.id,
    userId: listing.userId,
    title: listing.title,
    profileType: listing.profileType,
    status: listing.status,
    price: listing.price,
    currency: listing.currency,
    isFree: listing.isFree,
    location: listing.location,
  });
}
