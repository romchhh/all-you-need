/**
 * Утиліта для генерації посилань на бота
 */

/**
 * Отримує базове посилання на бота
 */
export const getBotBaseUrl = (): string => {
  const botUrl = process.env.NEXT_PUBLIC_BOT_URL;
  const botUsername = process.env.NEXT_PUBLIC_BOT_USERNAME;
  
  if (botUrl) {
    // Видаляємо trailing slash якщо є
    return botUrl.replace(/\/$/, '');
  }
  
  if (botUsername) {
    return `https://t.me/${botUsername}`;
  }
  
  // Fallback для розробки
  console.warn('NEXT_PUBLIC_BOT_URL or NEXT_PUBLIC_BOT_USERNAME not configured');
  return 'https://t.me/TradeGroundBot';
};

/**
 * Посилання для Telegram WebApp.openTelegramLink — лише t.me / telegram.me.
 */
export const getBotTelegramOpenUrl = (): string => {
  const raw = getBotBaseUrl().trim();
  if (/^https:\/\/(t\.me|telegram\.me)\//i.test(raw)) {
    return raw;
  }
  const botUsername = process.env.NEXT_PUBLIC_BOT_USERNAME;
  if (botUsername) {
    return `https://t.me/${botUsername.replace(/^@/, '')}`;
  }
  return raw.startsWith('http') ? raw : `https://t.me/${raw.replace(/^@/, '')}`;
};

/**
 * Генерує посилання на бота з параметром start
 */
export const getBotStartLink = (startParam: string): string => {
  const baseUrl = getBotBaseUrl();
  return `${baseUrl}?start=${startParam}`;
};

/**
 * Генерує посилання для поділу профілю
 */
export const getProfileShareLink = (telegramId: string | number): string => {
  return getBotStartLink(`user_${telegramId}`);
};

/**
 * Генерує посилання для поділу оголошення
 */
export const getListingShareLink = (listingId: number): string => {
  return getBotStartLink(`listing_${listingId}`);
};

/**
 * Deep link для відкриття оголошення в Mini App.
 * Формат t.me/Bot/app?startapp=… — коректний cold-open (на відміну від web_app HTTPS URL).
 */
function miniAppStartAppLink(startapp: string): string {
  const botUsername = (
    process.env.NEXT_PUBLIC_BOT_USERNAME ||
    process.env.BOT_USERNAME ||
    ''
  ).replace(/^@/, '');
  if (botUsername) {
    return `https://t.me/${botUsername}/app?startapp=${startapp}`;
  }
  const baseUrl = getBotBaseUrl().replace(/\/$/, '');
  if (/\/app$/i.test(baseUrl)) {
    return `${baseUrl}?startapp=${startapp}`;
  }
  return `${baseUrl}/app?startapp=${startapp}`;
}

export const getListingMiniAppLink = (listingId: number): string => {
  return miniAppStartAppLink(`listing_${listingId}`);
};

/** Deep link на публічний профіль продавця / бізнес-сторінку в Mini App. */
export const getUserProfileMiniAppLink = (telegramId: string | number): string => {
  return miniAppStartAppLink(`user_${telegramId}`);
};

/** Deep link на відгуки бізнес-профілю в Mini App. */
export const getBusinessReviewsMiniAppLink = (telegramId: string | number): string => {
  return miniAppStartAppLink(`user_${telegramId}_reviews`);
};

/** Deep link у власний кабінет (профіль / реклама) в Mini App. */
export const getBusinessCabinetMiniAppLink = (): string => {
  return miniAppStartAppLink('business');
};

/** Cold-open Mini App home — t.me/Bot/app. */
export const getMiniAppHomeLink = (): string => {
  const botUsername = (
    process.env.NEXT_PUBLIC_BOT_USERNAME ||
    process.env.BOT_USERNAME ||
    ''
  ).replace(/^@/, '');
  if (botUsername) {
    return `https://t.me/${botUsername}/app`;
  }
  return getBotBaseUrl().replace(/\/$/, '') + '/app';
};

/** Публічний base URL Mini App (для коротких /p/{id} тощо). */
export const getWebappPublicBaseUrl = (): string => {
  const base =
    (typeof process !== 'undefined' &&
      (process.env.NEXT_PUBLIC_BASE_URL ||
        process.env.NEXT_PUBLIC_WEBAPP_URL ||
        process.env.WEBAPP_URL)) ||
    'https://tradegrnd.com';
  return String(base).replace(/\/$/, '');
};

/** Публічний веб-сайт (web.tradegrnd.com), окремо від Mini App. */
export const getWebSiteBaseUrl = (): string => {
  const base =
    (typeof process !== 'undefined' &&
      (process.env.NEXT_PUBLIC_SITE_URL || process.env.WEB_SITE_URL)) ||
    'https://web.tradegrnd.com';
  return String(base).replace(/\/$/, '');
};

/** SEO-сторінка оголошення на веб-сайті. */
export const getListingWebSiteLink = (listingId: number): string => {
  return `${getWebSiteBaseUrl()}/listing/${listingId}`;
};

/** Коротке посилання на перше фото оголошення (редирект /p/{id}). */
export const getListingPhotoShortLink = (listingId: number): string => {
  return `${getWebappPublicBaseUrl()}/p/${listingId}`;
};

