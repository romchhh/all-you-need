'use client';

import { Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { ALL_GERMANY_CITY_ID, resolveHeaderCity } from '@/lib/cities';
import { getLocale, type Lang } from '@/lib/i18n';
import { langFromPathname } from '@/lib/locale-path';

type Props = {
  children: React.ReactNode;
  signedIn: boolean;
  email?: string | null;
};

function SiteChromeInner({ children, signedIn, email }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lang: Lang = langFromPathname(pathname) || 'ru';
  const city = resolveHeaderCity(searchParams.get('city'));
  const t = getLocale(lang);

  return (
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
  );
}

function SiteChromeFallback({ children, signedIn, email }: Props) {
  const lang: Lang = 'ru';
  const city = ALL_GERMANY_CITY_ID;
  const t = getLocale(lang);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader lang={lang} city={city} t={t} signedIn={signedIn} email={email} />
      <main className="flex-1">{children}</main>
      <SiteFooter lang={lang} t={t} />
    </div>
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
