import { headers, cookies } from 'next/headers';
import type { Lang } from '@/lib/i18n';
import { DEFAULT_LANG, LOCALE_COOKIE, LOCALE_HEADER, isLang } from '@/lib/locale-path';

/** Server-side locale from middleware header / cookie / optional ?lang fallback. */
export async function getRequestLang(searchLang?: string | null): Promise<Lang> {
  const h = await headers();
  const fromHeader = h.get(LOCALE_HEADER);
  if (isLang(fromHeader)) return fromHeader;

  const jar = await cookies();
  const fromCookie = jar.get(LOCALE_COOKIE)?.value;
  if (isLang(fromCookie)) return fromCookie;

  if (isLang(searchLang)) return searchLang;
  return DEFAULT_LANG;
}
