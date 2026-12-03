import { describe, expect, it } from 'vitest';
import {
  PORTFOLIO_MAX,
  normalizeListingIds,
  parseListingDisplayConfig,
  parsePortfolioImages,
  parsePortfolioItems,
  seedVisibleBusinessListingIds,
  serializeListingDisplayConfig,
  serializePortfolioImages,
  serializePortfolioItems,
} from '@/lib/businessProfileSettings';

describe('parsePortfolioImages', () => {
  it('returns empty for null/empty', () => {
    expect(parsePortfolioImages(null)).toEqual([]);
    expect(parsePortfolioImages('')).toEqual([]);
    expect(parsePortfolioImages('   ')).toEqual([]);
  });

  it('parses JSON array of paths', () => {
    expect(parsePortfolioImages('["a.jpg","b.png"]')).toEqual(['a.jpg', 'b.png']);
  });

  it('filters non-strings and blanks', () => {
    expect(parsePortfolioImages('[1,"ok",""]')).toEqual(['ok']);
  });

  it('returns empty on invalid JSON', () => {
    expect(parsePortfolioImages('not-json')).toEqual([]);
  });
});

describe('parsePortfolioItems', () => {
  it('parses objects with optional description', () => {
    expect(
      parsePortfolioItems(
        JSON.stringify([{ url: 'a.jpg', description: '  Work  ' }, { path: 'b.png' }, 'c.jpg'])
      )
    ).toEqual([
      { url: 'a.jpg', description: 'Work' },
      { url: 'b.png' },
      { url: 'c.jpg' },
    ]);
  });

  it('dedupes urls and caps at PORTFOLIO_MAX', () => {
    const paths = Array.from({ length: PORTFOLIO_MAX + 5 }, (_, i) => `p${i}.jpg`);
    const items = parsePortfolioItems(JSON.stringify(['x.jpg', 'x.jpg', ...paths]));
    expect(items[0]?.url).toBe('x.jpg');
    expect(items.length).toBe(PORTFOLIO_MAX);
  });
});

describe('serializePortfolioImages', () => {
  it('dedupes, trims, and caps at PORTFOLIO_MAX', () => {
    const paths = Array.from({ length: PORTFOLIO_MAX + 5 }, (_, i) => `p${i}.jpg`);
    const parsed = JSON.parse(serializePortfolioImages([' x ', 'x', ...paths])) as string[];
    expect(parsed[0]).toBe('x');
    expect(parsed.length).toBe(PORTFOLIO_MAX);
  });
});

describe('serializePortfolioItems', () => {
  it('stores plain string array when no descriptions', () => {
    expect(serializePortfolioItems(['a.jpg', 'b.jpg'])).toBe('["a.jpg","b.jpg"]');
  });

  it('stores objects when descriptions present', () => {
    const raw = serializePortfolioItems([
      { url: 'a.jpg', description: 'One' },
      { url: 'b.jpg' },
    ]);
    expect(JSON.parse(raw)).toEqual([
      { url: 'a.jpg', description: 'One' },
      { url: 'b.jpg' },
    ]);
  });
});

describe('parseListingDisplayConfig', () => {
  it('parses manual mode and keeps numeric ids', () => {
    expect(parseListingDisplayConfig(JSON.stringify({ mode: 'manual', ids: [10, '20', 0] }))).toEqual({
      mode: 'manual',
      ids: [10, 20, 0],
    });
  });

  it('round-trips serialize/parse for manual selection', () => {
    const raw = serializeListingDisplayConfig('manual', [7, 9]);
    expect(parseListingDisplayConfig(raw)).toEqual({ mode: 'manual', ids: [7, 9] });
  });
});

describe('seedVisibleBusinessListingIds', () => {
  it('drops orphan linked ids so count does not show fake selection', () => {
    const ids = seedVisibleBusinessListingIds({
      selectedListingIds: [999],
      listings: [
        { id: '11', profileType: 'personal' },
        { id: 22, profileType: 'personal' },
      ],
    });
    expect(ids).toEqual([]);
  });

  it('keeps business profileType and valid linked ids with string/number mix', () => {
    const ids = seedVisibleBusinessListingIds({
      selectedListingIds: ['11', 999],
      listings: [
        { id: '11', profileType: 'personal' },
        { id: 22, profileType: 'business' },
      ],
    });
    expect(ids).toEqual([22, 11]);
  });

  it('normalizes bigint-like values without duplicates', () => {
    expect(normalizeListingIds([BigInt(1), '1', 2, 0, 'x', -3])).toEqual([1, 2]);
  });
});
