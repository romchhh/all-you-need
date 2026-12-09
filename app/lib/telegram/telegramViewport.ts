/**
 * Viewport Telegram Mini App:
 * - мобільні (ios / android / android_x): expand + fullscreen;
 * - десктоп / веб / macOS / будь-що інше: без expand/fullscreen.
 *
 * Відступи шапки: у fullscreen — safeAreaInset + contentSafeAreaInset від Telegram;
 * якщо insets 0 (WebView ще під хром) — згортаємо, щоб не зсунути лого/фото.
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
  safeAreaInset?: TgSafeInsets;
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

function collapseHeaderInsets(root: HTMLElement): void {
  delete root.dataset.tgFullscreen;
  root.style.setProperty('--app-safe-top', '0px');
  root.style.setProperty('--app-header-extra-top', '0.35rem');
}

/**
 * Синхрон відступів шапки під стан Mini App.
 * Fullscreen з реальними insets Telegram → застосовуємо їх.
 * Інакше згортаємо (не дублюємо env(safe-area) поверх уже зсунутого WebView).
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

  const safeTop = tg.safeAreaInset?.top;
  const contentTop = tg.contentSafeAreaInset?.top;
  const hasSafe = typeof safeTop === 'number';
  const hasContent = typeof contentTop === 'number';

  if (tg.isFullscreen === true) {
    if (hasSafe || hasContent) {
      const s = hasSafe ? Number(safeTop) : 0;
      const c = hasContent ? Number(contentTop) : 0;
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
 * У т.ч. з повідомлення підписки на пошук — теж requestFullscreen.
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
