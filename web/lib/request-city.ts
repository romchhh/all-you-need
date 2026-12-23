import { cookies } from 'next/headers';
import { ALL_GERMANY_CITY_ID, CITY_COOKIE, resolveHeaderCity } from '@/lib/cities';

export { CITY_COOKIE };

/** Catalog filter city, or undefined for all of Germany. */
export function catalogCity(raw?: string | null): string | undefined {
  const resolved = resolveHeaderCity(raw || '');
  if (!resolved || resolved === ALL_GERMANY_CITY_ID) return undefined;
  return resolved;
}

export function headerCity(raw?: string | null): string {
  return resolveHeaderCity(raw || '');
}

/** Prefer explicit ?city=, then cookie, then all of Germany. */
export async function getRequestCity(searchCity?: string | null): Promise<string | undefined> {
  if (searchCity) return catalogCity(searchCity);
  const jar = await cookies();
  return catalogCity(jar.get(CITY_COOKIE)?.value);
}

export async function getRequestHeaderCity(searchCity?: string | null): Promise<string> {
  if (searchCity) return headerCity(searchCity);
  const jar = await cookies();
  return headerCity(jar.get(CITY_COOKIE)?.value);
}
