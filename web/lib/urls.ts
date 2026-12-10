import { WEB_CATEGORIES } from '@/lib/categories';

const CYR_MAP: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  є: 'ye',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'yi',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};

/** SEO slug from title (RU/UK → latin). */
export function slugify(input: string, max = 72): string {
  const lower = (input || '').trim().toLowerCase();
  let out = '';
  for (const ch of lower) {
    if (CYR_MAP[ch] != null) out += CYR_MAP[ch];
    else if (/[a-z0-9]/.test(ch)) out += ch;
    else if (/[\s_/.,;:]+/.test(ch) || ch === '-' || ch === '–' || ch === '—') out += '-';
    else out += '';
  }
  out = out
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, max)
    .replace(/-$/g, '');
  return out || 'item';
}

/** ЧПУ: /listing/2-komn-kvartira-9201 */
export function listingHref(id: number, title: string): string {
  return `/listing/${slugify(title)}-${id}`;
}

/** Accepts `9201`, `slug-9201`, trailing id. */
export function parseListingParam(param: string): number | null {
  const raw = (param || '').trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const id = Number(raw);
    return Number.isFinite(id) ? id : null;
  }
  const m = raw.match(/-(\d+)$/);
  if (!m) return null;
  const id = Number(m[1]);
  return Number.isFinite(id) ? id : null;
}

export function categoryHref(dbOrSlug: string): string {
  const key = (dbOrSlug || '').trim().toLowerCase();
  const found = WEB_CATEGORIES.find(
    (c) =>
      c.slug === key ||
      c.id === key ||
      c.dbIds.some((id) => id.toLowerCase() === key),
  );
  return `/c/${found?.slug || key || 'home'}`;
}

export function categorySlugFromDb(dbOrSlug: string): string {
  return categoryHref(dbOrSlug).replace(/^\/c\//, '');
}

export function resolveLocaleKeySafe(dbOrSlug: string) {
  const slug = categorySlugFromDb(dbOrSlug);
  return WEB_CATEGORIES.find((c) => c.slug === slug)?.localeKey;
}

/** ЧПУ: /business/mobel-montage-berlin-9001 */
export function businessHref(id: number, name: string): string {
  return `/business/${slugify(name)}-${id}`;
}

export function parseBusinessParam(param: string): number | null {
  return parseListingParam(param);
}

/** ЧПУ: /seller/ivan-petrov-42 */
export function sellerHref(id: number, name: string): string {
  return `/seller/${slugify(name)}-${id}`;
}

export function parseSellerParam(param: string): number | null {
  return parseListingParam(param);
}
