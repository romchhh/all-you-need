export type CityOption = {
  id: string;
  ru: string;
  uk: string;
};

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
};

export function isAllGermanyCity(city: string | null | undefined): boolean {
  const value = (city || '').trim().toLowerCase();
  return !value || value === 'germany' || value === '__all__' || value === 'all';
}

export function resolveHeaderCity(raw: string | null | undefined): string {
  const requested = (raw || '').trim();
  if (!requested || isAllGermanyCity(requested)) return ALL_GERMANY_CITY_ID;
  if (HEADER_CITIES.some((item) => item.id === requested)) return requested;
  return ALL_GERMANY_CITY_ID;
}

export function cityLabel(city: string, lang: 'ru' | 'uk'): string {
  if (isAllGermanyCity(city)) return ALL_GERMANY_CITY[lang];
  const known = HEADER_CITIES.find((c) => c.id.toLowerCase() === city.toLowerCase());
  if (known) return known[lang];
  const extra = EXTRA[city];
  if (extra) return extra[lang];
  return city;
}
