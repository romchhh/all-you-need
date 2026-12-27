'use client';

import { useEffect, useState } from 'react';
import { ListingCard } from '@/components/ListingCard';
import type { WebListingCard } from '@/lib/home';

type Query = {
  q?: string;
  city?: string;
  category?: string;
  sub?: string;
  sort?: string;
  free?: boolean;
  condition?: string;
  currency?: string;
  priceMin?: string;
  priceMax?: string;
};

export function CatalogGrid({
  initialCards,
  total,
  query,
  lang,
}: {
  initialCards: WebListingCard[];
  total: number;
  query: Query;
  lang: string;
}) {
  const [cards, setCards] = useState(initialCards);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const uk = lang === 'uk';
  const hasMore = cards.length < total;
  const signature = `${total}:${initialCards.map((card) => card.id).join(',')}`;

  useEffect(() => {
    setCards(initialCards);
    // Reset when the server catalog result changes after filters/search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  async function loadMore() {
    if (busy || !hasMore) return;
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.q) params.set('q', query.q);
      if (query.city) params.set('city', query.city);
      if (query.category) params.set('category', query.category);
      if (query.sub) params.set('sub', query.sub);
      if (query.sort) params.set('sort', query.sort);
      if (query.free) params.set('free', '1');
      if (query.condition) params.set('condition', query.condition);
      if (query.currency) params.set('currency', query.currency);
      if (query.priceMin) params.set('priceMin', query.priceMin);
      if (query.priceMax) params.set('priceMax', query.priceMax);
      params.set('offset', String(cards.length));
      params.set('limit', '24');
      const res = await fetch(`/api/listings?${params.toString()}`);
      if (!res.ok) {
        setError(uk ? 'Не вдалося завантажити ще оголошення' : 'Не удалось загрузить ещё объявления');
        return;
      }
      const data = await res.json();
      const next = Array.isArray(data.cards) ? (data.cards as WebListingCard[]) : [];
      setCards((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...next.filter((c) => !seen.has(c.id))];
      });
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5">
        {cards.map((card) => (
          <ListingCard key={card.id} card={card} />
        ))}
      </div>
      {error ? <p className="mt-4 text-center text-[13px] text-red-600">{error}</p> : null}
      {hasMore ? (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={busy}
            className="rounded-full border border-[var(--tg-border)] bg-white px-5 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)] hover:bg-[var(--tg-surface)] disabled:opacity-50"
          >
            {busy ? (uk ? 'Завантажуємо…' : 'Загружаем…') : uk ? 'Показати ще' : 'Показать ещё'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
