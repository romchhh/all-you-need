'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  ensureTelegramViewportFullscreen,
  expandTelegramViewportIfMobile,
  isTelegramMobileClient,
  isTelegramNotificationListingEntry,
  syncTelegramHeaderInsets,
} from '@/lib/telegram/telegramViewport';

/**
 * Готовність Mini App + viewport на кожній сторінці.
 * Fullscreen лише на мобільних (ios/android); на десктопі — ні.
 * Повторюємо sync: telegram-web-app.js з defer і web_app з повідомлення
 * часто готові пізніше за перший paint (лого/фото інакше з’їжджають вниз).
 */
export function TelegramMiniAppViewport() {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      ensureTelegramViewportFullscreen();
    };
    run();
    const timers = [50, 150, 400, 1000].map((ms) => setTimeout(run, ms));
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    let attached: ReturnType<typeof attachViewportListeners> | null = null;

    const tryAttach = () => {
      if (cancelled || attached) return;
      const tg = window.Telegram?.WebApp;
      if (!tg || typeof tg.onEvent !== 'function') return;
      attached = attachViewportListeners(tg as Parameters<typeof attachViewportListeners>[0]);
    };

    tryAttach();
    const timers = [50, 200, 600, 1500].map((ms) => setTimeout(tryAttach, ms));

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      attached?.();
    };
  }, []);

  return null;
}

function attachViewportListeners(tg: {
  onEvent: (eventType: string, eventHandler: () => void) => void;
  offEvent?: (eventType: string, eventHandler: () => void) => void;
  isFullscreen?: boolean;
  exitFullscreen?: () => void;
  requestFullscreen?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  platform?: string;
  expand?: () => void;
}): () => void {
  const onViewport = () => {
    if (!isTelegramMobileClient(tg)) {
      if (tg.isFullscreen && typeof tg.exitFullscreen === 'function') {
        try {
          tg.exitFullscreen();
        } catch {
          /* ignore */
        }
      }
      syncTelegramHeaderInsets(tg);
      return;
    }

    expandTelegramViewportIfMobile(tg);
    syncTelegramHeaderInsets(tg);

    // Не форсуємо fullscreen на вході з DM (?listing=&telegramId=)
    if (
      !isTelegramNotificationListingEntry() &&
      typeof tg.isVersionAtLeast === 'function' &&
      tg.isVersionAtLeast('8.0')
    ) {
      if (tg.isFullscreen === false && typeof tg.requestFullscreen === 'function') {
        try {
          tg.requestFullscreen();
        } catch {
          /* ignore */
        }
      }
    }
  };

  tg.onEvent('viewportChanged', onViewport);
  tg.onEvent('fullscreenChanged', onViewport);
  tg.onEvent('safeAreaChanged', onViewport);
  tg.onEvent('contentSafeAreaChanged', onViewport);
  onViewport();

  return () => {
    tg.offEvent?.('viewportChanged', onViewport);
    tg.offEvent?.('fullscreenChanged', onViewport);
    tg.offEvent?.('safeAreaChanged', onViewport);
    tg.offEvent?.('contentSafeAreaChanged', onViewport);
  };
}
