export function apiError(
  lang: string | null | undefined,
  uk: string,
  ru: string,
): string {
  return lang === 'ru' ? ru : uk;
}
