'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { HEADER_CITIES } from '@/lib/cities';
import { getLocale, type Lang } from '@/lib/i18n';

type Props = {
  children: React.ReactNode;
  signedIn: boolean;
  email?: string | null;
};

function resolveCity(raw: string | null) {
  const requested = raw || 'Berlin';
  return HEADER_CITIES.some((item) => item.id === requested) ? requested : 'Berlin';
}

function SiteChromeInner({ children, signedIn, email }: Props) {
  const searchParams = useSearchParams();
  const lang: Lang = searchParams.get('lang') === 'uk' ? 'uk' : 'ru';
  const city = resolveCity(searchParams.get('city'));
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
  const city = 'Berlin';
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
