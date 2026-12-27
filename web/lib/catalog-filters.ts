import { isAllGermanyCity } from '@/lib/cities';
import { CITY_ALIASES, foldCityKey, normalizeCityInput } from '@/lib/city-normalize';

export function citySearchTerms(city: string | null | undefined): string[] {
  const raw = (city || '').trim();
  if (!raw || isAllGermanyCity(raw)) return [];
  const canonical = normalizeCityInput(raw);
  const terms = new Set<string>([raw, canonical]);
  for (const [alias, mapped] of Object.entries(CITY_ALIASES)) {
    if (foldCityKey(mapped) === foldCityKey(canonical)) terms.add(alias);
  }
  const folded = foldCityKey(canonical);
  if (folded && folded !== canonical.toLowerCase()) terms.add(folded);
  return Array.from(terms).filter(Boolean);
}

function locationMatches(term: string): Record<string, unknown>[] {
  return [
    { location: { equals: term, mode: 'insensitive' } },
    { location: { startsWith: `${term},`, mode: 'insensitive' } },
    { location: { startsWith: `${term} `, mode: 'insensitive' } },
    { location: { startsWith: `${term}-`, mode: 'insensitive' } },
    { location: { contains: term, mode: 'insensitive' } },
  ];
}

export function listingCityWhere(city: string | null | undefined): Record<string, unknown> | null {
  const terms = citySearchTerms(city);
  if (!terms.length) return null;
  return { OR: terms.flatMap((term) => locationMatches(term)) };
}

export function businessCityWhere(city: string | null | undefined): Record<string, unknown> | null {
  const terms = citySearchTerms(city);
  if (!terms.length) return null;
  return {
    OR: terms.map((term) => ({ city: { contains: term, mode: 'insensitive' } })),
  };
}

/** Public catalog: active/approved and not past expiresAt. */
export function publicListingWhere(city?: string | null): Record<string, unknown> {
  const and: Record<string, unknown>[] = [
    { status: { in: ['active', 'approved'] } },
    { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
  ];
  const cityWhere = listingCityWhere(city);
  if (cityWhere) and.push(cityWhere);
  return { AND: and };
}

export function listingsCountLabel(count: number, lang: 'ru' | 'uk'): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (lang === 'uk') {
    if (n > 10 && n < 20) return `${count} оголошень`;
    if (n1 === 1) return `${count} оголошення`;
    if (n1 >= 2 && n1 <= 4) return `${count} оголошення`;
    return `${count} оголошень`;
  }
  if (n > 10 && n < 20) return `${count} объявлений`;
  if (n1 === 1) return `${count} объявление`;
  if (n1 >= 2 && n1 <= 4) return `${count} объявления`;
  return `${count} объявлений`;
}

export function reviewsCountLabel(count: number, lang: 'ru' | 'uk' | string): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (lang === 'uk') {
    if (n > 10 && n < 20) return 'відгуків';
    if (n1 === 1) return 'відгук';
    if (n1 >= 2 && n1 <= 4) return 'відгуки';
    return 'відгуків';
  }
  if (n > 10 && n < 20) return 'отзывов';
  if (n1 === 1) return 'отзыв';
  if (n1 >= 2 && n1 <= 4) return 'отзыва';
  return 'отзывов';
}
