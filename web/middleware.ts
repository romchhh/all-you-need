import { NextResponse } from 'next/server';
import NextAuth from 'next-auth';
import { authConfig } from '@/auth.config';
import type { Lang } from '@/lib/i18n';
import { CITY_COOKIE, resolveHeaderCity } from '@/lib/cities';
import {
  DEFAULT_LANG,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  isLang,
  stripLocalePrefix,
} from '@/lib/locale-path';

const { auth } = NextAuth(authConfig);

const STATIC_EXT = /\.[a-zA-Z0-9]+$/;

function rewriteWithLocale(
  req: { headers: Headers },
  url: URL,
  lang: Lang,
): NextResponse {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(LOCALE_HEADER, lang);
  const res = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  res.cookies.set(LOCALE_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365 });
  return res;
}

function nextWithLocale(req: { headers: Headers }, lang: Lang): NextResponse {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(LOCALE_HEADER, lang);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.cookies.set(LOCALE_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365 });
  return res;
}

function withCityCookie(res: NextResponse, cityParam: string | null): NextResponse {
  if (!cityParam) return res;
  res.cookies.set(CITY_COOKIE, resolveHeaderCity(cityParam), {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });
  return res;
}

export default auth(async (req) => {
  const { pathname, searchParams } = req.nextUrl;

  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/uk/admin') ||
    pathname.startsWith('/images') ||
    pathname.startsWith('/listings') ||
    pathname.startsWith('/avatars') ||
    pathname.startsWith('/uploads') ||
    pathname === '/favicon.ico' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/opengraph-image' ||
    pathname === '/twitter-image' ||
    STATIC_EXT.test(pathname)
  ) {
    return NextResponse.next();
  }

  const cityParam = searchParams.get('city');
  const listingParam = searchParams.get('listing');
  const numericListing = pathname.match(/^\/(uk\/)?listing\/(\d+)$/);
  if (numericListing) {
    try {
      const canonicalRes = await fetch(
        new URL(`/api/listings/canonical?id=${numericListing[2]}`, req.nextUrl.origin),
        { headers: { cookie: req.headers.get('cookie') || '' } },
      );
      if (canonicalRes.ok) {
        const data = (await canonicalRes.json()) as { href?: string };
        if (data.href) {
          const url = req.nextUrl.clone();
          url.pathname = numericListing[1] ? `/uk${data.href}` : data.href;
          return NextResponse.redirect(url, 308);
        }
      }
    } catch {
      /* fall through to listing page redirect */
    }
  }
  if (pathname === '/bazaar' || pathname === '/uk/bazaar') {
    const url = req.nextUrl.clone();
    const uk = pathname.startsWith('/uk/');
    if (listingParam && /^\d+$/.test(listingParam)) {
      url.pathname = uk ? `/uk/listing/${listingParam}` : `/listing/${listingParam}`;
      url.searchParams.delete('listing');
    } else {
      url.pathname = uk ? '/uk/search' : '/search';
    }
    return NextResponse.redirect(url);
  }

  const qLang = searchParams.get('lang');
  if (isLang(qLang)) {
    const url = req.nextUrl.clone();
    url.searchParams.delete('lang');
    const bare = stripLocalePrefix(pathname);
    if (qLang === 'uk') {
      url.pathname = bare === '/' ? '/uk' : `/uk${bare}`;
    } else {
      url.pathname = bare;
    }
    const res = NextResponse.redirect(url);
    res.cookies.set(LOCALE_COOKIE, qLang, { path: '/', maxAge: 60 * 60 * 24 * 365 });
    return withCityCookie(res, cityParam);
  }

  const first = pathname.split('/').filter(Boolean)[0];
  if (isLang(first)) {
    // Canonical RU is unprefixed — /ru/... → /
    if (first === 'ru') {
      const url = req.nextUrl.clone();
      url.pathname = stripLocalePrefix(pathname);
      const res = NextResponse.redirect(url);
      res.cookies.set(LOCALE_COOKIE, 'ru', { path: '/', maxAge: 60 * 60 * 24 * 365 });
      return withCityCookie(res, cityParam);
    }

    const bare = stripLocalePrefix(pathname);
    const url = req.nextUrl.clone();
    url.pathname = bare;
    return withCityCookie(rewriteWithLocale(req, url, first), cityParam);
  }

  return withCityCookie(nextWithLocale(req, DEFAULT_LANG), cityParam);
});

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
