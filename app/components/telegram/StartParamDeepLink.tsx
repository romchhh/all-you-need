'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  OPEN_BUSINESS_FLOW_KEY,
  OPEN_CREATE_LISTING_KEY,
  START_PARAM_APPLIED_KEY,
  parseStartParam,
  readTelegramStartParam,
} from '@/utils/telegramStartParam';

function resolveLang(pathname: string | null): 'uk' | 'ru' {
  // Prefer saved UI language so deep-links don't force /uk and overwrite preference.
  try {
    const saved = localStorage.getItem('language');
    if (saved === 'uk' || saved === 'ru') return saved;
  } catch {
    /* ignore */
  }
  if (pathname?.startsWith('/ru')) return 'ru';
  if (pathname?.startsWith('/uk')) return 'uk';
  return 'uk';
}

/**
 * Ловить t.me/Bot/app?startapp=business|create|listing_N на будь-якій сторінці
 * (WebApp часто відкриває одразу /bazaar, минаючи /[lang]/page).
 */
export function StartParamDeepLink() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (pathname?.startsWith('/admin')) return;

    let cancelled = false;

    const apply = (raw: string): boolean => {
      const action = parseStartParam(raw);
      if (!action || action.type === 'unknown') return false;

      const already = sessionStorage.getItem(START_PARAM_APPLIED_KEY);
      if (already === raw) {
        // Прапорці могли лишитись після редіректу — не ігноруємо business/create flags
        if (action.type === 'business' && sessionStorage.getItem(OPEN_BUSINESS_FLOW_KEY) === '1') {
          const lang = resolveLang(pathname);
          if (!pathname?.includes('/profile')) {
            router.replace(`/${lang}/profile`);
          }
          return true;
        }
        return true;
      }

      sessionStorage.setItem(START_PARAM_APPLIED_KEY, raw);
      const lang = resolveLang(pathname);

      if (action.type === 'listing') {
        // Той самий оверлей, що з вітрини (не SEO /listing/), щоб шапка збігалась
        router.replace(`/${lang}/bazaar?listing=${action.id}`);
        return true;
      }
      if (action.type === 'user') {
        const tab = action.tab === 'reviews' ? '&tab=reviews' : '';
        router.replace(`/${lang}/bazaar?user=${encodeURIComponent(action.telegramId)}${tab}`);
        return true;
      }
      if (action.type === 'business') {
        sessionStorage.setItem(OPEN_BUSINESS_FLOW_KEY, '1');
        router.replace(`/${lang}/profile`);
        return true;
      }
      if (action.type === 'create') {
        sessionStorage.setItem(OPEN_CREATE_LISTING_KEY, '1');
        if (!pathname?.includes('/bazaar')) {
          router.replace(`/${lang}/bazaar`);
        }
        return true;
      }
      return false;
    };

    const tryOnce = (): boolean => {
      try {
        window.Telegram?.WebApp?.ready?.();
      } catch {
        /* ignore */
      }
      const sp = readTelegramStartParam();
      if (!sp) return false;
      return apply(sp);
    };

    if (tryOnce()) return;

    // Telegram script / initData можуть з’явитись із затримкою
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (cancelled) return;
      attempts += 1;
      if (tryOnce() || attempts >= 30) {
        window.clearInterval(timer);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pathname, router]);

  return null;
}
