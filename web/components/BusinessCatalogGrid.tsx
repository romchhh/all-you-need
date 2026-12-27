'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Star } from 'lucide-react';
import { BusinessCover } from '@/components/BusinessCover';
import type { WebBusinessCard } from '@/lib/home';
import { businessHref } from '@/lib/urls';
import { withLang } from '@/lib/locale-path';

export function BusinessCatalogGrid({
  initialCards,
  total,
  lang,
  query,
}: {
  initialCards: WebBusinessCard[];
  total: number;
  lang: string;
  query: {
    q?: string;
    city?: string;
    sphere?: string;
    direction?: string;
    area?: string;
    minRating?: string;
    bizSort?: string;
  };
}) {
  const [cards, setCards] = useState(initialCards);
  const [busy, setBusy] = useState(false);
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
    try {
      const params = new URLSearchParams();
      if (query.q) params.set('q', query.q);
      if (query.city) params.set('city', query.city);
      if (query.sphere) params.set('sphere', query.sphere);
      if (query.direction) params.set('direction', query.direction);
      if (query.area) params.set('area', query.area);
      if (query.minRating) params.set('minRating', query.minRating);
      if (query.bizSort) params.set('bizSort', query.bizSort);
      params.set('offset', String(cards.length));
      params.set('limit', '24');
      const res = await fetch(`/api/businesses?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      const next = Array.isArray(data.cards) ? (data.cards as WebBusinessCard[]) : [];
      setCards((prev) => {
        const seen = new Set(prev.map((card) => card.id));
        return [...prev, ...next.filter((card) => !seen.has(card.id))];
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.id} href={withLang(businessHref(card.id, card.name), lang)} className="group">
            <div className="relative">
              <BusinessCover
                src={card.coverUrl}
                className="h-[160px] w-full rounded-[20px] object-cover sm:h-[176px]"
              />
              <span className="absolute bottom-0 left-5 flex h-12 w-12 translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-[13px] font-semibold text-[var(--tg-lime)] ring-[3px] ring-white">
                {card.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={card.logoUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  card.initials
                )}
              </span>
            </div>
            <div className="px-0.5 pt-8">
              <h2 className="truncate text-[16px] font-bold text-[var(--tg-ink)] group-hover:underline">
                {card.name}
              </h2>
              <p className="mt-1 line-clamp-2 text-[13px] text-[var(--tg-muted)]">
                {card.description || '—'}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                <span className="inline-flex items-center gap-1 text-[var(--tg-ink)]">
                  <MapPin size={13} className="text-[var(--tg-muted)]" aria-hidden />
                  {card.city}
                </span>
                {card.reviewsCount > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[var(--tg-ink)]">
                    <Star size={13} className="fill-[var(--tg-star)] text-[var(--tg-star)]" aria-hidden />
                    <span className="font-medium">{card.rating.toFixed(1)}</span>
                    <span className="text-[var(--tg-muted)]">({card.reviewsCount})</span>
                  </span>
                ) : null}
              </div>
            </div>
          </Link>
        ))}
      </div>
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
