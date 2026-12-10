import type { Lang } from '@/lib/i18n';

export const LOCALES = ['ru', 'uk'] as const;
export const DEFAULT_LANG: Lang = 'ru';
export const LOCALE_HEADER = 'x-locale';
export const LOCALE_COOKIE = 'NEXT_LOCALE';

export function isLang(value: string | null | undefined): value is Lang {
  return value === 'ru' || value === 'uk';
}

/** Strip leading /ru or /uk from a pathname. */
export function stripLocalePrefix(pathname: string): string {
  const clean = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const parts = clean.split('/');
  if (parts[1] && isLang(parts[1])) {
    const rest = `/${parts.slice(2).join('/')}`.replace(/\/$/, '') || '/';
    return rest;
  }
  return clean.replace(/\/$/, '') || '/';
}

/** Read locale from the first path segment (`/uk/...` → uk). */
export function langFromPathname(pathname: string | null | undefined): Lang | null {
  if (!pathname) return null;
  const seg = pathname.split('/').filter(Boolean)[0];
  return isLang(seg) ? seg : null;
}

/**
 * Build a localized href.
 * - uk → `/uk/...`
 * - ru → unprefixed `/...` (canonical default)
 */
export function withLang(path: string, lang: Lang | string): string {
  const L: Lang = lang === 'uk' ? 'uk' : 'ru';
  const [pathnamePart, query = ''] = path.split('?');
  let pathname = pathnamePart || '/';
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  pathname = stripLocalePrefix(pathname);

  let localized: string;
  if (L === 'uk') {
    localized = pathname === '/' ? '/uk' : `/uk${pathname}`;
  } else {
    localized = pathname;
  }

  // Drop legacy ?lang=
  if (query) {
    const params = new URLSearchParams(query);
    params.delete('lang');
    const qs = params.toString();
    return qs ? `${localized}?${qs}` : localized;
  }
  return localized;
}

/** Switch language while keeping the current path (+ optional search without lang). */
export function switchLangPath(
  pathname: string,
  search: string,
  nextLang: Lang,
): string {
  const bare = stripLocalePrefix(pathname);
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  params.delete('lang');
  const qs = params.toString();
  const base = withLang(bare, nextLang);
  return qs ? `${base}?${qs}` : base;
}
