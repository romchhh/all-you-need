import { prisma, ensureListingApiRawColumns } from '@/lib/prisma';
import {
  sendTelegramMessage,
  sendTelegramPhotoWithFallbacks,
} from '@/lib/telegram/telegramNotifications';
import { listingNotifyPhotoUrlCandidates } from '@/lib/telegram/listingNotifyMedia';
import { getUserLanguage } from '@/utils/userHelpers';
import { getCurrencySymbol } from '@/utils/currency';
import { listingCityKeyFromLocation } from '@/lib/city/cityNormalization';
import { nowSQLite } from '@/utils/dateHelpers';
import { isBusinessProfilePubliclyVisible } from '@/lib/businessCabinetState';
import { sqlBooleanIsTrue } from '@/lib/dbSql';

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

function webappHttpsBase(): string {
  const base = (
    process.env.WEBAPP_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_WEBAPP_URL ||
    ''
  ).replace(/\/$/, '');
  return base.startsWith('https://') ? base : '';
}

/** Mini App HTTPS buttons — same pattern as approve/follower notifs (reliable taps). */
function buildWebAppButtons(params: {
  lang: 'ru' | 'uk';
  listingId: number;
  sellerTelegramId: string;
  followerTelegramId: string;
}): {
  disable_web_page_preview: true;
  reply_markup?: {
    inline_keyboard: Array<Array<{ text: string; web_app: { url: string } }>>;
  };
} {
  const base = webappHttpsBase();
  if (!base) {
    return { disable_web_page_preview: true };
  }

  const listingUrl =
    `${base}/${params.lang}/bazaar?listing=${params.listingId}` +
    `&telegramId=${encodeURIComponent(params.followerTelegramId)}`;
  const businessUrl =
    `${base}/${params.lang}/profile?telegramId=${encodeURIComponent(params.sellerTelegramId)}`;

  return {
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: params.lang === 'ru' ? 'Открыть объявление' : 'Відкрити оголошення',
            web_app: { url: listingUrl },
          },
        ],
        [
          {
            text: params.lang === 'ru' ? 'Перейти к бизнесу' : 'Перейти до бізнесу',
            web_app: { url: businessUrl },
          },
        ],
      ],
    },
  };
}

/** Атомарно «займає» право на разове сповіщення підписникам (редагування / презалив не повторюють). */
async function claimBusinessFollowNotify(listingId: number): Promise<boolean> {
  await ensureListingApiRawColumns();
  const stamp = nowSQLite();
  const result = await prisma.$executeRawUnsafe(
    `UPDATE "Listing"
     SET "businessFollowersNotifiedAt" = ?
     WHERE id = ? AND "businessFollowersNotifiedAt" IS NULL`,
    stamp,
    listingId,
  );
  return Number(result) > 0;
}

/** Знімаємо claim — для retry після повного/часткового фейлу або reject. */
export async function releaseBusinessFollowNotify(listingId: number): Promise<void> {
  try {
    await ensureListingApiRawColumns();
    await prisma.$executeRawUnsafe(
      `UPDATE "Listing" SET "businessFollowersNotifiedAt" = NULL WHERE id = ?`,
      listingId,
    );
  } catch (err) {
    console.error('[BusinessFollow notify] release failed', listingId, err);
  }
}

async function sendFollowerNotice(
  telegramId: string,
  photoUrls: string[],
  message: string,
  options: ReturnType<typeof buildWebAppButtons>,
): Promise<boolean> {
  if (photoUrls.length > 0) {
    const photoOk = await sendTelegramPhotoWithFallbacks(telegramId, photoUrls, message, options);
    if (photoOk) return true;
  }
  return sendTelegramMessage(telegramId, message, options);
}

/**
 * Сповіщає підписників Business-профілю про нове активне оголошення (profileType=business).
 * Лише один раз на оголошення — не при редагуванні / презаливі.
 * Якщо ніхто / не всі отримали — claim знімається, щоб cron міг повторити.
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

  // PG: isActive is boolean — never COALESCE(bool, 1) (42804).
  const followers = (await prisma.$queryRawUnsafe(
    `SELECT bf."followerUserId" as "followerUserId", CAST(u."telegramId" AS TEXT) as "telegramId"
     FROM "BusinessFollow" bf
     INNER JOIN "User" u ON u.id = bf."followerUserId"
     WHERE bf."businessProfileId" = ?
       AND bf."followerUserId" != ?
       AND ${sqlBooleanIsTrue('u."isActive"')}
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

  const photoUrls = await listingNotifyPhotoUrlCandidates(params.listingId);
  const safeTitle = escapeHtmlTelegram(params.title);
  const safeBiz = escapeHtmlTelegram(profile.businessName || 'Business');
  const cityRaw =
    listingCityKeyFromLocation(String(params.location || '')) ||
    String(params.location || '').trim() ||
    '—';
  const safeCity = escapeHtmlTelegram(cityRaw);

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

      // Формат під макет Vayson: заголовок + назва + ціна + місто + пояснення + 2 кнопки.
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

      const options = buildWebAppButtons({
        lang,
        listingId: params.listingId,
        sellerTelegramId,
        followerTelegramId: tid,
      });

      const ok = await sendFollowerNotice(tid, photoUrls, message, options);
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
      ` photos=${photoUrls.length}` +
      (failedFollowerIds.length ? ` failed=[${failedFollowerIds.join(',')}]` : ''),
  );

  // Keep claim only when EVERY follower was reached — otherwise cron can retry.
  if (notified < followers.length) {
    await releaseBusinessFollowNotify(params.listingId);
    return {
      notified,
      skipped: notified === 0 ? 'send_failed' : 'partial_retryable',
      followers: followers.length,
    };
  }

  return { notified, skipped: 'ok', followers: followers.length };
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
