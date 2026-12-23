'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LocaleProvider } from '@/components/LocaleProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { resolveHeaderCity } from '@/lib/cities';
import { getLocale, type Lang } from '@/lib/i18n';
import { langFromPathname } from '@/lib/locale-path';
import { CITY_COOKIE } from '@/lib/cities';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { FavoritesSync } from '@/components/FavoritesSync';

type Props = {
  children: React.ReactNode;
  lang: Lang;
  signedIn: boolean;
  email?: string | null;
  initialCity?: string;
};

function readCityCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${CITY_COOKIE}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function useResolvedLang(serverLang: Lang): Lang {
  const [lang, setLang] = useState<Lang>(serverLang);

  useEffect(() => {
    const sync = () => {
      setLang(langFromPathname(window.location.pathname) || 'ru');
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [serverLang]);

  return lang;
}

function SiteChromeInner({ children, lang: serverLang, signedIn, email, initialCity }: Props) {
  const searchParams = useSearchParams();
  const urlCity = searchParams.get('city');
  const [cookieCity, setCookieCity] = useState<string | null>(initialCity || null);
  const city = resolveHeaderCity(urlCity || cookieCity);
  const lang = useResolvedLang(serverLang);
  const t = getLocale(lang);

  useEffect(() => {
    if (urlCity) {
      const next = resolveHeaderCity(urlCity);
      document.cookie = `${CITY_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      setCookieCity(next);
    }
    const sync = () => setCookieCity(readCityCookie());
    if (!urlCity) sync();
    window.addEventListener('tg-city-changed', sync);
    return () => window.removeEventListener('tg-city-changed', sync);
  }, [urlCity]);

  return (
    <LocaleProvider lang={lang}>
      <FavoritesSync />
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader
          lang={lang}
          city={city}
          t={t}
          signedIn={signedIn}
          email={email}
        />
        <main className="flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
        <SiteFooter lang={lang} t={t} />
        <MobileBottomNav
          lang={lang}
          t={t}
          signedIn={signedIn}
          onOpenCategories={() => window.dispatchEvent(new Event('tg-open-categories'))}
        />
      </div>
    </LocaleProvider>
  );
}

function SiteChromeFallback({ children, lang: serverLang, signedIn, email, initialCity }: Props) {
  const city = resolveHeaderCity(initialCity);
  const lang = useResolvedLang(serverLang);
  const t = getLocale(lang);

  return (
    <LocaleProvider lang={lang}>
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader lang={lang} city={city} t={t} signedIn={signedIn} email={email} />
        <main className="flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
        <SiteFooter lang={lang} t={t} />
        <MobileBottomNav
          lang={lang}
          t={t}
          signedIn={signedIn}
          onOpenCategories={() => window.dispatchEvent(new Event('tg-open-categories'))}
        />
      </div>
    </LocaleProvider>
  );
}

/** Unified site chrome: same header + footer as homepage on every page. */
export function SiteChrome(props: Props) {
  return (
    <Suspense fallback={<SiteChromeFallback {...props} />}>
      <SiteChromeInner {...props} />
    </Suspense>
  );
}
