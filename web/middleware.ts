import { NextResponse } from 'next/server';
import NextAuth from 'next-auth';
import { authConfig } from '@/auth.config';
import type { Lang } from '@/lib/i18n';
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

export default auth((req) => {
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
    return res;
  }

  const first = pathname.split('/').filter(Boolean)[0];
  if (isLang(first)) {
    // Canonical RU is unprefixed — /ru/... → /
    if (first === 'ru') {
      const url = req.nextUrl.clone();
      url.pathname = stripLocalePrefix(pathname);
      const res = NextResponse.redirect(url);
      res.cookies.set(LOCALE_COOKIE, 'ru', { path: '/', maxAge: 60 * 60 * 24 * 365 });
      return res;
    }

    const bare = stripLocalePrefix(pathname);
    const url = req.nextUrl.clone();
    url.pathname = bare;
    return rewriteWithLocale(req, url, first);
  }

  return nextWithLocale(req, DEFAULT_LANG);
});

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
