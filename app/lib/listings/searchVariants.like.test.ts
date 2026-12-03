import { describe, expect, it } from 'vitest';
import {
  appendListingTextSearch,
  listingMatchesSearchQuery,
  sqlLikeContainsPattern,
  sqlLikeWholeWordPattern,
} from '@/lib/listings/searchVariants';

describe('sqlLikeContainsPattern', () => {
  it('wraps term with % and strips wildcards', () => {
    expect(sqlLikeContainsPattern('iphone')).toBe('%iphone%');
    expect(sqlLikeContainsPattern('100%')).toBe('%100%');
    expect(sqlLikeContainsPattern('_test')).toBe('%test%');
    expect(sqlLikeContainsPattern('  a_b%c  ')).toBe('%abc%');
  });
});

describe('sqlLikeWholeWordPattern', () => {
  it('pads term with spaces for whole-word LIKE', () => {
    expect(sqlLikeWholeWordPattern('работа')).toBe('% работа %');
    expect(sqlLikeWholeWordPattern('iphone')).toBe('% iphone %');
  });
});

describe('listingMatchesSearchQuery', () => {
  it('ignores parser author lines', () => {
    expect(
      listingMatchesSearchQuery(
        {
          title: 'Продам авто',
          description: 'Продам авто\n👤 Автор: @bmw',
          location: 'Berlin',
        },
        'bmw'
      )
    ).toBe(false);
  });

  it('matches title even when the author line is someone else', () => {
    expect(
      listingMatchesSearchQuery(
        {
          title: 'BMW X5',
          description: '👤 Автор: @other',
          location: 'Berlin',
        },
        'bmw'
      )
    ).toBe(true);
  });

  it('matches every word, not only a contiguous phrase', () => {
    expect(
      listingMatchesSearchQuery(
        { title: 'Розробка чат ботів', description: '', location: 'Kyiv' },
        'ботів чат'
      )
    ).toBe(true);
  });

  it('matches city aliases with and without umlauts', () => {
    expect(
      listingMatchesSearchQuery(
        { title: 'Квартира', description: '', location: 'München' },
        'мюнхен'
      )
    ).toBe(true);
    expect(
      listingMatchesSearchQuery(
        { title: 'Квартира', description: '', location: 'Munchen' },
        'мюнхен'
      )
    ).toBe(true);
  });

  it('does not match работа inside работает / рабочем', () => {
    expect(
      listingMatchesSearchQuery(
        {
          title: 'Холодильник 140 см',
          description: 'В отличном состоянии, всё работает',
          location: 'Berlin',
        },
        'Работа'
      )
    ).toBe(false);
    expect(
      listingMatchesSearchQuery(
        {
          title: 'Sony PlayStation 5',
          description: 'Приставка в рабочем состоянии',
          location: 'Hamburg',
        },
        'работа'
      )
    ).toBe(false);
  });

  it('matches job listings and case forms of работа', () => {
    expect(
      listingMatchesSearchQuery(
        { title: 'Работа курьером', description: 'График свободный', location: 'Berlin' },
        'работа'
      )
    ).toBe(true);
    expect(
      listingMatchesSearchQuery(
        { title: 'Ищу работу в Берлине', description: '', location: 'Berlin' },
        'работа'
      )
    ).toBe(true);
  });
});

describe('appendListingTextSearch', () => {
  it('binds three placeholders per form and uses whole-word patterns', () => {
    const params: unknown[] = [];
    const where = appendListingTextSearch("WHERE l.status = 'active'", params, 'bmw', 'l');
    // Ігноруємо char(63) / рядкові літерали — рахуємо лише bind ` ? `
    const placeholders = where.match(/ \?/g) ?? [];
    expect(placeholders.length).toBe(params.length);
    expect(placeholders.length % 3).toBe(0);
    expect(params).toContain('% bmw %');
    expect(where).toContain('char(63)');
  });
});
