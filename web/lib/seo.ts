import type { Metadata } from 'next';
import { withLang } from '@/lib/locale-path';
import { listingHref } from '@/lib/urls';

export const SITE_NAME = 'TradeGround';
export const SITE_TAGLINE_RU =
  'Маркетплейс объявлений и бизнеса в Германии — купить, продать, найти услуги';
export const SITE_TAGLINE_UK =
  'Маркетплейс оголошень і бізнесу в Німеччині — купити, продати, знайти послуги';

/** Public web origin (canonical). */
export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.AUTH_URL ||
    'https://web.tradegrnd.com';
  return raw.replace(/\/$/, '');
}

export function absoluteUrl(path = '/'): string {
  const base = getSiteUrl();
  if (!path || path === '/') return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function defaultMetadata(): Metadata {
  const site = getSiteUrl();
  return {
    metadataBase: new URL(site),
    title: {
      default: `${SITE_NAME} — ${SITE_TAGLINE_RU}`,
      template: `%s | ${SITE_NAME}`,
    },
    description: SITE_TAGLINE_RU,
    applicationName: SITE_NAME,
    authors: [{ name: SITE_NAME }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    keywords: [
      'TradeGround',
      'объявления Германия',
      'маркетплейс Германия',
      'купить продать Германия',
      'Kleinanzeigen',
      'объявления Берлин',
      'бизнес профиль',
      'услуги Германия',
    ],
    category: 'marketplace',
    alternates: {
      canonical: '/',
      languages: {
        ru: '/',
        uk: '/uk',
        'x-default': '/',
      },
    },
    openGraph: {
      type: 'website',
      locale: 'ru_RU',
      alternateLocale: ['uk_UA'],
      url: site,
      siteName: SITE_NAME,
      title: SITE_NAME,
      description: SITE_TAGLINE_RU,
    },
    twitter: {
      card: 'summary_large_image',
      title: SITE_NAME,
      description: SITE_TAGLINE_RU,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    icons: {
      icon: [{ url: '/images/mini-logo.png', type: 'image/png' }],
      apple: [{ url: '/images/mini-logo.png' }],
    },
    verification: {
      // Fill in Search Console / Bing tokens via env when available
      ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
        ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
        : {}),
    },
  };
}

export function pageMetadata(opts: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  noIndex?: boolean;
  lang?: 'ru' | 'uk';
}): Metadata {
  const lang = opts.lang === 'uk' ? 'uk' : 'ru';
  const bare = opts.path.replace(/^\/uk(?=\/|$)/, '') || '/';
  const localizedPath = withLang(bare, lang);
  const url = absoluteUrl(localizedPath);
  return {
    title: opts.title,
    description: opts.description,
    alternates: {
      canonical: localizedPath,
      languages: {
        ru: withLang(bare, 'ru'),
        uk: withLang(bare, 'uk'),
        'x-default': withLang(bare, 'ru'),
      },
    },
    openGraph: {
      title: opts.title,
      description: opts.description,
      url,
      siteName: SITE_NAME,
      locale: lang === 'uk' ? 'uk_UA' : 'ru_RU',
      type: 'website',
      ...(opts.image
        ? { images: [{ url: opts.image, alt: opts.title }] }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: opts.title,
      description: opts.description,
      ...(opts.image ? { images: [opts.image] } : {}),
    },
    robots: opts.noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}

export function jsonLdScript(data: Record<string, unknown> | Record<string, unknown>[]) {
  return {
    __html: JSON.stringify(data).replace(/</g, '\\u003c'),
  };
}

export function organizationJsonLd() {
  const site = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: site,
    logo: absoluteUrl('/images/mini-logo.png'),
    sameAs: [
      process.env.NEXT_PUBLIC_BOT_URL ||
        (process.env.NEXT_PUBLIC_BOT_USERNAME
          ? `https://t.me/${process.env.NEXT_PUBLIC_BOT_USERNAME.replace(/^@/, '')}`
          : 'https://t.me/TradeGroundBot'),
    ].filter(Boolean),
  };
}

export function websiteJsonLd() {
  const site = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: site,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${site}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
    inLanguage: ['ru', 'uk'],
  };
}

export function listingJsonLd(listing: {
  id: number;
  title: string;
  description: string;
  priceLabel: string;
  images: string[];
  city: string;
  isFree: boolean;
}) {
  const url = absoluteUrl(listingHref(listing.id, listing.title));
  const priceMatch = listing.priceLabel.replace(/[^\d.,]/g, '').replace(',', '.');
  const price = listing.isFree ? '0' : priceMatch || undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.description.slice(0, 5000),
    image: listing.images.slice(0, 8),
    url,
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'EUR',
      ...(price != null && price !== '' ? { price } : {}),
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/UsedCondition',
      areaServed: listing.city || 'Germany',
    },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
