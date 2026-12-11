'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LocaleProvider } from '@/components/LocaleProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { ALL_GERMANY_CITY_ID, resolveHeaderCity } from '@/lib/cities';
import { getLocale, type Lang } from '@/lib/i18n';
import { langFromPathname } from '@/lib/locale-path';

type Props = {
  children: React.ReactNode;
  lang: Lang;
  signedIn: boolean;
  email?: string | null;
};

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

function SiteChromeInner({ children, lang: serverLang, signedIn, email }: Props) {
  const searchParams = useSearchParams();
  const city = resolveHeaderCity(searchParams.get('city'));
  const lang = useResolvedLang(serverLang);
  const t = getLocale(lang);

  return (
    <LocaleProvider lang={lang}>
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader
          lang={lang}
          city={city}
          t={t}
          signedIn={signedIn}
          email={email}
        />
        <main className="flex-1">{children}</main>
        <SiteFooter lang={lang} t={t} />
      </div>
    </LocaleProvider>
  );
}

function SiteChromeFallback({ children, lang: serverLang, signedIn, email }: Props) {
  const city = ALL_GERMANY_CITY_ID;
  const lang = useResolvedLang(serverLang);
  const t = getLocale(lang);

  return (
    <LocaleProvider lang={lang}>
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader lang={lang} city={city} t={t} signedIn={signedIn} email={email} />
        <main className="flex-1">{children}</main>
        <SiteFooter lang={lang} t={t} />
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
