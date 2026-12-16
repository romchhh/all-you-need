export type PortfolioImageItem = { url: string; description?: string };

export const PORTFOLIO_MAX = 12;

export function parsePortfolioItems(raw: string | null | undefined): PortfolioImageItem[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: PortfolioImageItem[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim()) {
        out.push({ url: item.trim() });
      } else if (item && typeof item === 'object' && typeof (item as { url?: string }).url === 'string') {
        const url = String((item as { url: string }).url).trim();
        if (!url) continue;
        const description =
          typeof (item as { description?: string }).description === 'string'
            ? String((item as { description: string }).description).trim().slice(0, 200) || undefined
            : undefined;
        out.push({ url, description });
      }
      if (out.length >= PORTFOLIO_MAX) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function serializePortfolioItems(items: PortfolioImageItem[]): string {
  return JSON.stringify(
    items.slice(0, PORTFOLIO_MAX).map((i) =>
      i.description ? { url: i.url, description: i.description } : { url: i.url },
    ),
  );
}

export type ListingDisplayMode = 'all' | 'manual';

export function parseListingDisplayConfig(raw: string | null | undefined): {
  mode: ListingDisplayMode;
  ids: number[];
} {
  if (!raw) return { mode: 'all', ids: [] };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as { mode?: string; ids?: unknown[] };
      if (obj.mode === 'all') return { mode: 'all', ids: [] };
      if (obj.mode === 'manual' && Array.isArray(obj.ids)) {
        return {
          mode: 'manual',
          ids: obj.ids.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0),
        };
      }
    }
    if (Array.isArray(parsed)) {
      return {
        mode: 'manual',
        ids: parsed.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0),
      };
    }
  } catch {
    /* ignore */
  }
  return { mode: 'all', ids: [] };
}

export function serializeListingDisplayConfig(mode: ListingDisplayMode, ids: number[]): string {
  if (mode === 'all') return JSON.stringify({ mode: 'all' });
  return JSON.stringify({ mode: 'manual', ids });
}
