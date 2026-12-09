/**
 * Viewport Telegram Mini App:
 * - мобільні (ios / android / android_x): expand + fullscreen;
 * - десктоп / веб / macOS / будь-що інше: без expand/fullscreen.
 *
 * Відкриття з web_app-кнопки в DM (підписка на пошук) часто дає «фальшивий»
 * fullscreen: isFullscreen=true, але WebView уже під шапкою Telegram.
 * Тоді env(safe-area)+pt-9 дублюють відступ → лого і фото їдуть вниз.
 */

const MOBILE_PLATFORMS = new Set(['ios', 'android', 'android_x']);

type TgSafeInsets = { top?: number; bottom?: number; left?: number; right?: number };

type TgLike = {
  platform?: string;
  ready?: () => void;
  expand?: () => void;
  requestFullscreen?: () => void;
  exitFullscreen?: () => void;
  isFullscreen?: boolean;
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  disableVerticalSwipes?: () => void;
  enableVerticalSwipes?: () => void;
  /** Bot API 8+: системний safe-area (виріз). */
  safeAreaInset?: TgSafeInsets;
  /** Bot API 8+: додатковий відступ під UI Telegram у fullscreen. */
  contentSafeAreaInset?: TgSafeInsets;
};

function pxInset(value: number | undefined): string {
  return `${Math.max(0, Number(value) || 0)}px`;
}

function notifyHeaderRemeasure(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event('tg-header-insets'));
  } catch {
    /* ignore */
  }
}

/** Прапорець cold-open з DM (живе в модулі — URL telegramId прибирають одразу після mount). */
let notificationListingEntry = false;

/** Холодний вхід з DM-кнопки: ?listing=&telegramId= (підписка на пошук/місто тощо). */
export function isTelegramNotificationListingEntry(): boolean {
  if (notificationListingEntry) return true;
  if (typeof window === 'undefined') return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    if (sp.has('listing') && sp.has('telegramId')) {
      notificationListingEntry = true;
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

function collapseHeaderInsets(root: HTMLElement): void {
  delete root.dataset.tgFullscreen;
  root.style.setProperty('--app-safe-top', '0px');
  root.style.setProperty('--app-header-extra-top', '0.35rem');
}

/**
 * Синхрон відступів шапки під стан Mini App.
 * Не fullscreen / фальшивий fullscreen / insets=0 → згортаємо.
 * Справжній fullscreen → лише цифри від Telegram (safe + content).
 */
export function syncTelegramHeaderInsets(tg?: TgLike | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  // WebApp ще немає — не чіпаємо boot data-tg-mobile
  if (!tg) {
    notifyHeaderRemeasure();
    return;
  }

  const platform = (tg.platform || '').toLowerCase().trim();

  // Відомий десктоп/веб — прибираємо мобільні оверрайди
  if (platform && !MOBILE_PLATFORMS.has(platform)) {
    delete root.dataset.tgMobile;
    delete root.dataset.tgFullscreen;
    root.style.removeProperty('--app-safe-top');
    root.style.removeProperty('--app-header-extra-top');
    notifyHeaderRemeasure();
    return;
  }

  // Порожній platform або мобільний: тримаємо tg-mobile (boot уже міг виставити)
  root.dataset.tgMobile = '1';

  // Вхід з повідомлення підписки — ніколи не роздуваємо safe-area
  if (isTelegramNotificationListingEntry()) {
    collapseHeaderInsets(root);
    notifyHeaderRemeasure();
    return;
  }

  const safeTop = tg.safeAreaInset?.top;
  const contentTop = tg.contentSafeAreaInset?.top;
  const hasSafe = typeof safeTop === 'number';
  const hasContent = typeof contentTop === 'number';

  if (tg.isFullscreen === true) {
    if (hasSafe || hasContent) {
      const s = hasSafe ? Number(safeTop) : 0;
      const c = hasContent ? Number(contentTop) : 0;
      // «Fullscreen», але Telegram каже 0+0 — WebView уже під хром, не дублюємо
      if (s <= 0 && c <= 0) {
        collapseHeaderInsets(root);
        notifyHeaderRemeasure();
        return;
      }
      root.dataset.tgFullscreen = '1';
      root.style.setProperty('--app-safe-top', pxInset(s));
      root.style.setProperty('--app-header-extra-top', pxInset(c));
      notifyHeaderRemeasure();
      return;
    }
    // Fullscreen без Bot API insets: лише notch, без вгаданого pt-9 (2.25rem)
    root.dataset.tgFullscreen = '1';
    root.style.setProperty('--app-safe-top', 'max(env(safe-area-inset-top, 0px), 10px)');
    root.style.setProperty('--app-header-extra-top', '0.35rem');
    notifyHeaderRemeasure();
    return;
  }

  collapseHeaderInsets(root);
  notifyHeaderRemeasure();
}

/** Чи це мобільний клієнт Telegram (єдиний випадок для fullscreen). */
export function isTelegramMobileClient(tg?: TgLike | null): boolean {
  const platform = (tg?.platform || '').toLowerCase().trim();
  return MOBILE_PLATFORMS.has(platform);
}

/** Telegram Desktop / Web / macOS / unknown — не розгортати на весь екран. */
export function isTelegramDesktopClient(tg?: TgLike | null): boolean {
  return !isTelegramMobileClient(tg);
}

function exitDesktopFullscreen(tg: TgLike): void {
  if (tg.isFullscreen && typeof tg.exitFullscreen === 'function') {
    try {
      tg.exitFullscreen();
    } catch {
      /* ignore */
    }
  }
  if (typeof tg.enableVerticalSwipes === 'function') {
    try {
      tg.enableVerticalSwipes();
    } catch {
      /* ignore */
    }
  }
}

/** Expand лише на мобільних (картка товару, таби тощо). */
export function expandTelegramViewportIfMobile(tg?: TgLike | null): void {
  if (!tg || !isTelegramMobileClient(tg)) return;
  try {
    tg.expand?.();
  } catch {
    /* ignore */
  }
}

/**
 * Готовність Mini App + viewport-режим залежно від платформи.
 * Викликати після завантаження telegram-web-app.js (клієнт).
 */
export function ensureTelegramViewportFullscreen(): void {
  if (typeof window === 'undefined') return;

  const tg = window.Telegram?.WebApp as TgLike | undefined;
  if (!tg) return;

  try {
    tg.ready?.();

    // Комп / веб: ніколи не expand і не requestFullscreen
    if (!isTelegramMobileClient(tg)) {
      exitDesktopFullscreen(tg);
      syncTelegramHeaderInsets(tg);
      return;
    }

    tg.expand?.();
    syncTelegramHeaderInsets(tg);

    // Зменшує конфлікт жестів зі згортанням шита (Bot API 7.7+)
    if (typeof tg.disableVerticalSwipes === 'function') {
      tg.disableVerticalSwipes();
    }

    // З DM web_app (?listing=&telegramId=) НЕ просимо fullscreen —
    // інакше isFullscreen=true при вже зсунутому WebView → подвійний inset.
    if (isTelegramNotificationListingEntry()) {
      return;
    }

    // Справжній fullscreen без верхньої/нижньої панелі Telegram (Bot API 8.0+)
    const supportsV8 =
      typeof tg.isVersionAtLeast === 'function' && tg.isVersionAtLeast('8.0');
    if (supportsV8 && typeof tg.requestFullscreen === 'function') {
      tg.requestFullscreen();
      if (typeof tg.setHeaderColor === 'function') {
        try {
          tg.setHeaderColor('secondary_bg_color');
        } catch {
          /* ignore */
        }
      }
    }
  } catch (e) {
    console.warn('[ensureTelegramViewportFullscreen]', e);
  }
}
