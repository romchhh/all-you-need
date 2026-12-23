import { germanCities, isGermanCityValid } from '@/lib/german-cities';

/** Mini App parity: RU/UK/EN aliases → canonical German city name. */
export const CITY_ALIASES: Record<string, string> = {
  гамбург: 'Hamburg',
  hamburg: 'Hamburg',
  мюнхен: 'München',
  munich: 'München',
  muenchen: 'München',
  munchen: 'München',
  берлин: 'Berlin',
  берлін: 'Berlin',
  berlin: 'Berlin',
  кёльн: 'Köln',
  кельн: 'Köln',
  koln: 'Köln',
  cologne: 'Köln',
  дюссельдорф: 'Düsseldorf',
  dusseldorf: 'Düsseldorf',
  дüsseldorf: 'Düsseldorf',
  штутгарт: 'Stuttgart',
  stuttgart: 'Stuttgart',
  ганновер: 'Hannover',
  ганноверъ: 'Hannover',
  hannover: 'Hannover',
  hanover: 'Hannover',
  бремен: 'Bremen',
  bremen: 'Bremen',
  лейпциг: 'Leipzig',
  лейпціг: 'Leipzig',
  leipzig: 'Leipzig',
  дрезден: 'Dresden',
  dresden: 'Dresden',
  дортмунд: 'Dortmund',
  dortmund: 'Dortmund',
  эссен: 'Essen',
  ессен: 'Essen',
  essen: 'Essen',
  дуйсбург: 'Duisburg',
  duisburg: 'Duisburg',
  бонн: 'Bonn',
  bonn: 'Bonn',
  карлсруэ: 'Karlsruhe',
  карлсруе: 'Karlsruhe',
  karlsruhe: 'Karlsruhe',
  маннгейм: 'Mannheim',
  манхайм: 'Mannheim',
  мангейм: 'Mannheim',
  mannheim: 'Mannheim',
  нюрнберг: 'Nürnberg',
  nuremberg: 'Nürnberg',
  nuernberg: 'Nürnberg',
  франкфурт: 'Frankfurt',
  frankfurt: 'Frankfurt',
  'frankfurt am main': 'Frankfurt',
  wedel: 'Wedel',
};

export const POSTAL_CODE_TO_CITY: Record<string, string> = {
  '22880': 'Wedel',
  '20095': 'Hamburg',
  '10115': 'Berlin',
  '80331': 'München',
  '50667': 'Köln',
  '60311': 'Frankfurt',
  '70173': 'Stuttgart',
  '40213': 'Düsseldorf',
  '44135': 'Dortmund',
  '04109': 'Leipzig',
  '28195': 'Bremen',
  '30159': 'Hannover',
};

export function foldCityKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

const CANONICAL_BY_FOLD = new Map<string, string>();
for (const [alias, canonical] of Object.entries(CITY_ALIASES)) {
  CANONICAL_BY_FOLD.set(foldCityKey(alias), canonical);
  CANONICAL_BY_FOLD.set(foldCityKey(canonical), canonical);
}
for (const city of germanCities) {
  const folded = foldCityKey(city);
  if (!CANONICAL_BY_FOLD.has(folded)) CANONICAL_BY_FOLD.set(folded, city);
}

export function normalizeCityInput(city: string): string {
  const trimmed = city.trim();
  if (!trimmed) return '';
  if (/^\d{5}$/.test(trimmed) && POSTAL_CODE_TO_CITY[trimmed]) {
    return POSTAL_CODE_TO_CITY[trimmed];
  }
  const key = trimmed.toLowerCase();
  if (CITY_ALIASES[key]) return CITY_ALIASES[key];
  return CANONICAL_BY_FOLD.get(foldCityKey(trimmed)) || trimmed;
}

export function searchCitiesByQuery(query: string, limit = 20): string[] {
  const normalized = query.trim();
  if (!normalized) return [];
  if (/^\d{5}$/.test(normalized)) {
    const mapped = POSTAL_CODE_TO_CITY[normalized];
    if (mapped) return [mapped];
  }
  const canonical = normalizeCityInput(normalized);
  const foldedQuery = foldCityKey(normalized);
  const foldedCanonical = foldCityKey(canonical);
  const scored = germanCities
    .map((city) => {
      const folded = foldCityKey(city);
      const foldedNorm = foldCityKey(normalizeCityInput(city));
      let score = 99;
      if (folded === foldedQuery || folded === foldedCanonical || foldedNorm === foldedCanonical) score = 0;
      else if (
        folded.startsWith(foldedQuery) ||
        folded.startsWith(foldedCanonical) ||
        foldedNorm.startsWith(foldedCanonical)
      )
        score = 1;
      else if (
        folded.includes(foldedQuery) ||
        folded.includes(foldedCanonical) ||
        foldedNorm.includes(foldedCanonical)
      )
        score = 2;
      return { city, score };
    })
    .filter((item) => item.score < 99);
  const hasPrefix = scored.some((item) => item.score <= 1);
  const matches = scored
    .filter((item) => (hasPrefix ? item.score <= 1 : true))
    .map((item) => item.city);
  if (isGermanCityValid(canonical) && !matches.some((city) => foldCityKey(city) === foldCityKey(canonical))) {
    matches.unshift(canonical);
  }
  const unique: string[] = [];
  const seen = new Set<string>();
  const ranked = [...matches].sort((a, b) => {
    const score = (city: string) => {
      const folded = foldCityKey(city);
      if (folded === foldedQuery || folded === foldedCanonical) return 0;
      if (folded.startsWith(foldedQuery) || folded.startsWith(foldedCanonical)) return 1;
      return 2;
    };
    return score(a) - score(b) || a.localeCompare(b);
  });
  for (const city of ranked) {
    const key = foldCityKey(city);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(city);
    if (unique.length >= limit) break;
  }
  return unique;
}
