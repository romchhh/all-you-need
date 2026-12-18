import { prisma } from '@/lib/prisma';
import { ensureCitySubscriptionTable } from '@/lib/prisma';
import { listingCityKeyFromLocation } from '@/lib/city/cityNormalization';
import { sendTelegramMessage } from '@/lib/telegram/telegramNotifications';
import { getUserLanguage } from '@/utils/userHelpers';
import { getListingMiniAppLink } from '@/utils/botLinks';
import { sqlBooleanIsTrue } from '@/lib/dbSql';

function escapeHtmlTelegram(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Сповіщає підписників міста (крім автора) про нове активне оголошення в маркетплейсі.
 * Викликати без await після схвалення модерацією, щоб не блокувати відповідь адмінці.
 */
export async function notifyCitySubscribersOfNewMarketplaceListing(params: {
  listingId: number;
  userId: number;
  title: string;
  location: string;
}): Promise<void> {
  await ensureCitySubscriptionTable();

  const cityKey = listingCityKeyFromLocation(params.location);
  if (!cityKey) {
    if (process.env.NODE_ENV === 'development') {
      console.log(
        `[CitySubscription] skip listing=${params.listingId}: empty city from location`
      );
    }
    return;
  }

  const rows = (await prisma.$queryRawUnsafe(
    `SELECT CAST(u.telegramId AS TEXT) as telegramId
     FROM CitySubscription cs
     JOIN User u ON cs.userId = u.id
     WHERE cs.cityKey = ? AND cs.userId != ? AND ${sqlBooleanIsTrue('u.isActive')}`,
    cityKey,
    params.userId
  )) as Array<{ telegramId: number }>;

  console.log(
    `[CitySubscription] listing=${params.listingId} cityKey=${cityKey} subscribers=${rows.length}`
  );

  if (rows.length === 0) {
    return;
  }

  const safeTitle = escapeHtmlTelegram(params.title);
  const safeCity = escapeHtmlTelegram(cityKey);

  for (const row of rows) {
    const rawTid = row.telegramId as number | bigint | string;
    const tid =
      typeof rawTid === 'bigint'
        ? Number(rawTid)
        : typeof rawTid === 'string'
          ? parseInt(rawTid, 10)
          : Number(rawTid);
    if (!tid || !Number.isFinite(tid)) continue;

    const lang = await getUserLanguage(tid);
    const openUrl = getListingMiniAppLink(params.listingId);

    const message =
      lang === 'ru'
        ? `🔔 <b>Новое объявление в ${safeCity}</b>\n\n«${safeTitle}»\n\nОткройте витрину, чтобы посмотреть детали.`
        : `🔔 <b>Нове оголошення у ${safeCity}</b>\n\n«${safeTitle}»\n\nВідкрийте вітрину, щоб переглянути деталі.`;

    try {
      const ok = await sendTelegramMessage(tid, message, {
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: lang === 'ru' ? '🔗 Открыть' : '🔗 Відкрити',
                url: openUrl,
              },
            ],
          ],
        },
      });
      if (!ok) {
        console.error('[notifyCitySubscribers] sendTelegramMessage returned false for', tid);
      }
    } catch (e) {
      console.error('[notifyCitySubscribers] send failed for', tid, e);
    }

    await new Promise((r) => setTimeout(r, 45));
  }
}
