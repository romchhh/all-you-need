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
 * Deep link для відкриття оголошення в Mini App (t.me/bot?startapp=listing_ID)
 */
export const getListingMiniAppLink = (listingId: number): string => {
  const baseUrl = getBotBaseUrl();
  return `${baseUrl}?startapp=listing_${listingId}`;
};

/** Публічний base URL сайту (для коротких /p/{id} тощо). */
export const getWebappPublicBaseUrl = (): string => {
  const base =
    (typeof process !== 'undefined' &&
      (process.env.NEXT_PUBLIC_BASE_URL ||
        process.env.NEXT_PUBLIC_WEBAPP_URL ||
        process.env.WEBAPP_URL)) ||
    'https://tradegrnd.com';
  return String(base).replace(/\/$/, '');
};

/** Коротке посилання на перше фото оголошення (редирект /p/{id}). */
export const getListingPhotoShortLink = (listingId: number): string => {
  return `${getWebappPublicBaseUrl()}/p/${listingId}`;
};

