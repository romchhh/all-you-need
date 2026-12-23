import { germanCities, isGermanCityValid } from '@/lib/german-cities';
import { normalizeCityInput, searchCitiesByQuery } from '@/lib/city-normalize';

export type CityOption = {
  id: string;
  ru: string;
  uk: string;
};

export const CITY_COOKIE = 'tg_city';

/** Default header city: whole country (no city filter). */
export const ALL_GERMANY_CITY_ID = 'Germany';

export const ALL_GERMANY_CITY: CityOption = {
  id: ALL_GERMANY_CITY_ID,
  ru: 'Вся Германия',
  uk: 'Вся Німеччина',
};

/** Header city picker — same major cities as the Mini App. */
export const HEADER_CITIES: CityOption[] = [
  { id: 'Berlin', ru: 'Берлин', uk: 'Берлін' },
  { id: 'Hamburg', ru: 'Гамбург', uk: 'Гамбург' },
  { id: 'München', ru: 'Мюнхен', uk: 'Мюнхен' },
  { id: 'Köln', ru: 'Кёльн', uk: 'Кельн' },
  { id: 'Frankfurt', ru: 'Франкфурт', uk: 'Франкфурт' },
  { id: 'Stuttgart', ru: 'Штутгарт', uk: 'Штутгарт' },
  { id: 'Düsseldorf', ru: 'Дюссельдорф', uk: 'Дюссельдорф' },
  { id: 'Dortmund', ru: 'Дортмунд', uk: 'Дортмунд' },
  { id: 'Leipzig', ru: 'Лейпциг', uk: 'Лейпциг' },
  { id: 'Dresden', ru: 'Дрезден', uk: 'Дрезден' },
  { id: 'Hannover', ru: 'Ганновер', uk: 'Ганновер' },
  { id: 'Nürnberg', ru: 'Нюрнберг', uk: 'Нюрнберг' },
];

export const HEADER_CITY_OPTIONS: CityOption[] = [ALL_GERMANY_CITY, ...HEADER_CITIES];

const EXTRA: Record<string, { ru: string; uk: string }> = {
  Munich: { ru: 'Мюнхен', uk: 'Мюнхен' },
  Cologne: { ru: 'Кёльн', uk: 'Кельн' },
  Koln: { ru: 'Кёльн', uk: 'Кельн' },
  Germany: { ru: ALL_GERMANY_CITY.ru, uk: ALL_GERMANY_CITY.uk },
  __all__: { ru: ALL_GERMANY_CITY.ru, uk: ALL_GERMANY_CITY.uk },
  Essen: { ru: 'Эссен', uk: 'Ессен' },
  Bremen: { ru: 'Бремен', uk: 'Бремен' },
  Bonn: { ru: 'Бонн', uk: 'Бонн' },
  Duisburg: { ru: 'Дуйсбург', uk: 'Дуйсбург' },
  Karlsruhe: { ru: 'Карлсруэ', uk: 'Карлсруе' },
  Mannheim: { ru: 'Мангейм', uk: 'Мангейм' },
};

export function isAllGermanyCity(city: string | null | undefined): boolean {
  const value = (city || '').trim().toLowerCase();
  return !value || value === 'germany' || value === '__all__' || value === 'all';
}

function sanitizeCityId(raw: string): string | null {
  const value = raw.replace(/\s+/g, ' ').trim();
  if (value.length < 2 || value.length > 80) return null;
  if (/[<>{}[\]\\]|https?:/i.test(value)) return null;
  return value;
}

function canonicalGermanCity(requested: string): string | null {
  if (!isGermanCityValid(requested)) return null;
  return germanCities.find((city) => city.toLowerCase() === requested.toLowerCase()) || requested;
}

export function resolveHeaderCity(raw: string | null | undefined): string {
  const requested = (raw || '').trim();
  if (!requested || isAllGermanyCity(requested)) return ALL_GERMANY_CITY_ID;
  const known = HEADER_CITIES.find(
    (item) =>
      item.id.toLowerCase() === requested.toLowerCase() ||
      item.ru.toLowerCase() === requested.toLowerCase() ||
      item.uk.toLowerCase() === requested.toLowerCase(),
  );
  if (known) return known.id;
  const extraKey = Object.keys(EXTRA).find((id) => id.toLowerCase() === requested.toLowerCase());
  if (extraKey === 'Munich') return 'München';
  if (extraKey === 'Cologne' || extraKey === 'Koln') return 'Köln';
  const normalized = normalizeCityInput(requested);
  const german = canonicalGermanCity(normalized) || canonicalGermanCity(requested);
  if (german) return german;
  return sanitizeCityId(requested) || ALL_GERMANY_CITY_ID;
}

export function searchCityOptions(query: string, limit = 12): string[] {
  const q = query.trim();
  if (!q) return HEADER_CITIES.map((city) => city.id);
  const fromHeader = HEADER_CITIES.filter(
    (city) =>
      city.id.toLowerCase().includes(q.toLowerCase()) ||
      city.ru.toLowerCase().includes(q.toLowerCase()) ||
      city.uk.toLowerCase().includes(q.toLowerCase()),
  ).map((city) => city.id);
  const fromList = searchCitiesByQuery(q, limit);
  return Array.from(new Set([...fromHeader, ...fromList])).slice(0, limit);
}

export function cityLabel(city: string, lang: 'ru' | 'uk'): string {
  if (isAllGermanyCity(city)) return ALL_GERMANY_CITY[lang];
  const known = HEADER_CITIES.find((c) => c.id.toLowerCase() === city.toLowerCase());
  if (known) return known[lang];
  const extraKey = Object.keys(EXTRA).find((id) => id.toLowerCase() === city.toLowerCase());
  if (extraKey) return EXTRA[extraKey][lang];
  return city;
}
