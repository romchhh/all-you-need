/** Subscription key: trim, lower, collapse spaces. Same as Mini App. */
export function normalizeQueryKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}
