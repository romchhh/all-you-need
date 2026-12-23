'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { withLang } from '@/lib/locale-path';

const HISTORY_KEY = 'tg_search_history';

export function rememberSearchQuery(query: string) {
  const value = query.trim();
  if (value.length < 2 || typeof window === 'undefined') return;
  try {
    const prev = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') as string[];
    const next = [value, ...prev.filter((item) => item.toLowerCase() !== value.toLowerCase())].slice(0, 8);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function SearchDiscover({
  lang,
  city,
}: {
  lang: 'ru' | 'uk';
  city?: string;
}) {
  const uk = lang === 'uk';
  const [history, setHistory] = useState<string[]>([]);
  const [popular, setPopular] = useState<string[]>([]);

  useEffect(() => {
    try {
      const prev = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') as string[];
      setHistory(Array.isArray(prev) ? prev.slice(0, 8) : []);
    } catch {
      setHistory([]);
    }
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    void fetch(`/api/search/discover?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => setPopular(Array.isArray(data.queries) ? data.queries : []))
      .catch(() => setPopular([]));
  }, [city]);

  function hrefFor(query: string) {
    const params = new URLSearchParams();
    params.set('q', query);
    if (city) params.set('city', city);
    return `${withLang('/search', lang)}?${params.toString()}`;
  }

  if (!history.length && !popular.length) return null;

  return (
    <div className="mb-6 space-y-4">
      {history.length ? (
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--tg-muted)]">
            {uk ? 'Нещодавні запити' : 'Недавние запросы'}
          </p>
          <div className="flex flex-wrap gap-2">
            {history.map((item) => (
              <Link
                key={`h-${item}`}
                href={hrefFor(item)}
                className="rounded-full bg-[var(--tg-surface)] px-3 py-1.5 text-[13px] text-[var(--tg-ink)] hover:bg-[var(--tg-lime-soft)]"
              >
                {item}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
      {popular.length ? (
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--tg-muted)]">
            {uk ? 'Популярне зараз' : 'Популярное сейчас'}
          </p>
          <div className="flex flex-wrap gap-2">
            {popular.map((item) => (
              <Link
                key={`p-${item}`}
                href={hrefFor(item)}
                className="rounded-full border border-[var(--tg-border)] px-3 py-1.5 text-[13px] text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
              >
                {item}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
