'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Lang } from '@/lib/i18n';
import { langFromPathname, switchLangPath } from '@/lib/locale-path';

const LocaleContext = createContext<Lang>('ru');

function readBrowserLang(fallback: Lang): Lang {
  if (typeof window === 'undefined') return fallback;
  return langFromPathname(window.location.pathname) || 'ru';
}

export function LocaleProvider({ lang: serverLang, children }: { lang: Lang; children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => serverLang);

  useEffect(() => {
    const sync = () => {
      const next = readBrowserLang(serverLang);
      setLang(next);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [serverLang]);

  return <LocaleContext.Provider value={lang}>{children}</LocaleContext.Provider>;
}

/** Current UI language — prefer this over langFromPathname(usePathname) after /uk rewrite. */
export function useLang(): Lang {
  return useContext(LocaleContext);
}

/**
 * Full page language switch. Soft navigation is broken with middleware rewrite
 * (/uk → /), so we always hard-navigate using the real browser URL.
 */
export function useSwitchLang() {
  return useCallback((nextLang: Lang) => {
    if (typeof window === 'undefined') return;
    const pathname = window.location.pathname;
    const search = window.location.search;
    const current = langFromPathname(pathname) || 'ru';
    if (current === nextLang) return;
    // Keep cookie in sync before hard nav so SSR picks the right locale immediately.
    document.cookie = `NEXT_LOCALE=${nextLang};path=/;max-age=31536000;samesite=lax`;
    window.location.assign(switchLangPath(pathname, search, nextLang));
  }, []);
}

export function useLocaleChrome(serverLang: Lang) {
  const lang = useLang();
  const switchLang = useSwitchLang();
  return useMemo(() => ({ lang: lang || serverLang, switchLang }), [lang, serverLang, switchLang]);
}
