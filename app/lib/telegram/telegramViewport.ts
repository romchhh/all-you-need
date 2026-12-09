/**
 * Viewport Telegram Mini App:
 * - мобільні (ios / android / android_x): expand + fullscreen;
 * - десктоп / веб / macOS / будь-що інше: без expand/fullscreen.
 *
 * Шапка: той самий відступ, що на вітрині (notch + ≤ pt-9).
 * Не сумуємо safeAreaInset + contentSafeAreaInset — Telegram часто віддає
 * content уже з notch, і сума сильно опускає лого (особливо з DM-підписки).
 */

const MOBILE_PLATFORMS = new Set(['ios', 'android', 'android_x']);

/** Класичний запас під кнопки Telegram у fullscreen (колишній pt-9). */
const HEADER_CHROME_MAX_PX = 36;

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
  safeAreaInset?: TgSafeInsets;
  contentSafeAreaInset?: TgSafeInsets;
};

function pxInset(value: number): string {
  return `${Math.max(0, value)}px`;
}

function notifyHeaderRemeasure(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event('tg-header-insets'));
  } catch {
    /* ignore */
  }
}

function collapseHeaderInsets(root: HTMLElement): void {
  delete root.dataset.tgFullscreen;
  root.style.setProperty('--app-safe-top', '0px');
  root.style.setProperty('--app-header-extra-top', '0.35rem');
}

/**
 * Top-inset як на вітрині: notch + ≤36px під chrome.
 * Усе в --app-safe-top (без другої полиці --app-header-extra-top),
 * бо сума safe+content з DM сильно опускає лого.
 */
function applyFullscreenHeaderInsets(root: HTMLElement, tg: TgLike): void {
  root.dataset.tgFullscreen = '1';

  const s = typeof tg.safeAreaInset?.top === 'number' ? Math.max(0, tg.safeAreaInset.top) : 0;
  const c =
    typeof tg.contentSafeAreaInset?.top === 'number'
      ? Math.max(0, tg.contentSafeAreaInset.top)
      : 0;

  if (s > 0 || c > 0) {
    let topPx: number;
    if (s > 0 && c > 0) {
      // Не сумуємо: content часто вже містить notch. Кап = notch + pt-9.
      topPx = Math.min(Math.max(s, c), s + HEADER_CHROME_MAX_PX);
    } else if (c > 0) {
      topPx = Math.min(c, 59 + HEADER_CHROME_MAX_PX);
    } else {
      topPx = s + HEADER_CHROME_MAX_PX;
    }
    root.style.setProperty('--app-safe-top', pxInset(topPx));
    root.style.setProperty('--app-header-extra-top', '0px');
    return;
  }

  // Немає Bot API insets — класика вітрини: env(safe-area) + pt-9
  root.style.setProperty('--app-safe-top', 'max(env(safe-area-inset-top, 0px), 10px)');
  root.style.setProperty('--app-header-extra-top', '2.25rem');
}

/**
 * Синхрон відступів шапки під стан Mini App.
 */
export function syncTelegramHeaderInsets(tg?: TgLike | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (!tg) {
    notifyHeaderRemeasure();
    return;
  }

  const platform = (tg.platform || '').toLowerCase().trim();

  if (platform && !MOBILE_PLATFORMS.has(platform)) {
    delete root.dataset.tgMobile;
    delete root.dataset.tgFullscreen;
    root.style.removeProperty('--app-safe-top');
    root.style.removeProperty('--app-header-extra-top');
    notifyHeaderRemeasure();
    return;
  }

  root.dataset.tgMobile = '1';

  if (tg.isFullscreen === true) {
    applyFullscreenHeaderInsets(root, tg);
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
 * Готовність Mini App + viewport (вітрина, товар, вхід з підписки на пошук).
 */
export function ensureTelegramViewportFullscreen(): void {
  if (typeof window === 'undefined') return;

  const tg = window.Telegram?.WebApp as TgLike | undefined;
  if (!tg) return;

  try {
    tg.ready?.();

    if (!isTelegramMobileClient(tg)) {
      exitDesktopFullscreen(tg);
      syncTelegramHeaderInsets(tg);
      return;
    }

    tg.expand?.();
    syncTelegramHeaderInsets(tg);

    if (typeof tg.disableVerticalSwipes === 'function') {
      tg.disableVerticalSwipes();
    }

    const supportsV8 =
      typeof tg.isVersionAtLeast === 'function' && tg.isVersionAtLeast('8.0');
    if (supportsV8 && typeof tg.requestFullscreen === 'function') {
      try {
        tg.requestFullscreen();
      } catch {
        /* ignore */
      }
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
