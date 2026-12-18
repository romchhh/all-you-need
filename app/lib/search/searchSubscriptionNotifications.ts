import { prisma } from '@/lib/prisma';
import { ensureSearchSubscriptionTable } from '@/lib/prisma';
import { listingMatchesSearchQuery } from '@/lib/listings/searchVariants';
import { sendTelegramMessage, sendTelegramPhoto } from '@/lib/telegram/telegramNotifications';
import { firstListingNotifyPhotoUrl } from '@/lib/telegram/listingNotifyMedia';
import { getUserLanguage } from '@/utils/userHelpers';
import { getListingMiniAppLink } from '@/utils/botLinks';
import { sqlBooleanIsTrue } from '@/lib/dbSql';

function escapeHtmlTelegram(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeTelegramChatId(raw: unknown): string {
  if (raw == null) return '';
  if (typeof raw === 'bigint') return raw.toString();
  return String(raw).trim();
}

/**
 * Сповіщає підписників пошукового запиту про нове активне оголошення.
 * entityMode=listings — усі оголошення; businesses — лише business-оголошення.
 */
export async function notifySearchSubscribersOfNewMarketplaceListing(params: {
  listingId: number;
  userId: number;
  title: string;
  description: string;
  location: string;
  profileType?: string | null;
}): Promise<void> {
  await ensureSearchSubscriptionTable();

  const profileType = String(params.profileType || 'personal').toLowerCase();
  const isBusinessListing = profileType === 'business';

  const subs = (await prisma.$queryRawUnsafe(
    `SELECT ss.userId, ss.queryKey, ss.queryText, ss.entityMode,
            CAST(u.telegramId AS TEXT) AS telegramId
     FROM SearchSubscription ss
     JOIN User u ON ss.userId = u.id
     WHERE ss.entityMode IN ('listings', 'businesses')
       AND ss.userId != ?
       AND ${sqlBooleanIsTrue('u.isActive')}`,
    params.userId
  )) as Array<{
    userId: number;
    queryKey: string;
    queryText: string;
    entityMode: string;
    telegramId: string;
  }>;

  const listing = {
    title: params.title,
    description: params.description,
    location: params.location,
  };

  const matched = subs.filter((s) => {
    const mode = String(s.entityMode || 'listings').toLowerCase();
    if (mode === 'businesses' && !isBusinessListing) return false;
    return listingMatchesSearchQuery(listing, s.queryText);
  });

  console.log(
    `[SearchSubscription] listing=${params.listingId} candidates=${subs.length} matched=${matched.length}`
  );

  if (matched.length === 0) {
    return;
  }

  const photoUrl = await firstListingNotifyPhotoUrl(params.listingId);
  const safeTitle = escapeHtmlTelegram(params.title);
  const openUrl = getListingMiniAppLink(params.listingId);

  for (const sub of matched) {
    const tid = normalizeTelegramChatId(sub.telegramId);
    if (!tid) continue;

    const lang = await getUserLanguage(tid);
    const safeQuery = escapeHtmlTelegram(sub.queryText);

    const message =
      lang === 'ru'
        ? `🔎 <b>Новое объявление по запросу «${safeQuery}»</b>\n\n«${safeTitle}»\n\nОткройте витрину, чтобы посмотреть детали.`
        : `🔎 <b>Нове оголошення за запитом «${safeQuery}»</b>\n\n«${safeTitle}»\n\nВідкрийте вітрину, щоб переглянути деталі.`;

    const replyMarkup = {
      inline_keyboard: [
        [
          {
            text: lang === 'ru' ? '🔗 Открыть' : '🔗 Відкрити',
            url: openUrl,
          },
        ],
      ],
    };

    try {
      const ok = photoUrl
        ? (await sendTelegramPhoto(tid, photoUrl, message, { reply_markup: replyMarkup })) ||
          (await sendTelegramMessage(tid, message, {
            disable_web_page_preview: true,
            reply_markup: replyMarkup,
          }))
        : await sendTelegramMessage(tid, message, {
            disable_web_page_preview: true,
            reply_markup: replyMarkup,
          });
      if (!ok) {
        console.error('[SearchSubscription] sendTelegramMessage returned false for', tid);
      }
    } catch (e) {
      console.error('[SearchSubscription] send failed for', tid, e);
    }

    await new Promise((r) => setTimeout(r, 45));
  }
}

/** Завантажує оголошення з БД і розсилає сповіщення (шлях cron / бота). */
export async function notifySearchSubscribersForListingId(listingId: number): Promise<{
  ok: boolean;
  reason?: string;
  matched?: number;
}> {
  await ensureSearchSubscriptionTable();

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT l.id, l.userId, l.title, l.description, l.location, l.status,
            COALESCE(l.profileType, 'personal') as profileType
     FROM Listing l
     WHERE l.id = ?`,
    listingId
  )) as Array<{
    id: number;
    userId: number;
    title: string;
    description: string;
    location: string;
    status: string;
    profileType: string;
  }>;

  const listing = rows[0];
  if (!listing) {
    return { ok: false, reason: 'not_found' };
  }
  if (listing.status !== 'active') {
    return { ok: false, reason: 'not_active' };
  }

  const isBusinessListing = String(listing.profileType || 'personal').toLowerCase() === 'business';

  const subs = (await prisma.$queryRawUnsafe(
    `SELECT ss.queryText, ss.entityMode FROM SearchSubscription ss
     WHERE ss.entityMode IN ('listings', 'businesses') AND ss.userId != ?`,
    listing.userId
  )) as Array<{ queryText: string; entityMode: string }>;

  const matchCount = subs.filter((s) => {
    const mode = String(s.entityMode || 'listings').toLowerCase();
    if (mode === 'businesses' && !isBusinessListing) return false;
    return listingMatchesSearchQuery(
      {
        title: listing.title,
        description: listing.description,
        location: listing.location,
      },
      s.queryText
    );
  }).length;

  await notifySearchSubscribersOfNewMarketplaceListing({
    listingId: listing.id,
    userId: listing.userId,
    title: listing.title,
    description: listing.description,
    location: listing.location || '',
    profileType: listing.profileType,
  });

  return { ok: true, matched: matchCount };
}
