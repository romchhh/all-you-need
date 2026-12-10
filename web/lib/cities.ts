export type CityOption = {
  id: string;
  ru: string;
  uk: string;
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

const EXTRA: Record<string, { ru: string; uk: string }> = {
  Munich: { ru: 'Мюнхен', uk: 'Мюнхен' },
  Cologne: { ru: 'Кёльн', uk: 'Кельн' },
  Koln: { ru: 'Кёльн', uk: 'Кельн' },
};

export function cityLabel(city: string, lang: 'ru' | 'uk'): string {
  const known = HEADER_CITIES.find((c) => c.id.toLowerCase() === city.toLowerCase());
  if (known) return known[lang];
  const extra = EXTRA[city];
  if (extra) return extra[lang];
  return city;
}
