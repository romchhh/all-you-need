/** Same-origin relative path only. Blocks `//evil` and protocol-relative URLs. */
export function safeCallbackPath(raw: string | null | undefined, fallback = '/'): string {
  const value = (raw || '').trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  if (value.includes('://')) return fallback;
  return value;
}
