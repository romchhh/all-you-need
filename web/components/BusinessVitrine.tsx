'use client';

import { useMemo, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import type { WebListingCard } from '@/lib/home';

type Filter = 'all' | 'services' | 'products';

export function BusinessVitrine({
  listings,
  lang,
  emptyLabel,
}: {
  listings: WebListingCard[];
  lang: string;
  emptyLabel: string;
}) {
  const uk = lang === 'uk';
  const [filter, setFilter] = useState<Filter>('all');
  const filtered = useMemo(() => {
    if (filter === 'services') {
      return listings.filter((card) => card.category === 'services_work');
    }
    if (filter === 'products') {
      return listings.filter((card) => card.category !== 'services_work');
    }
    return listings;
  }, [filter, listings]);

  const chips: Array<{ id: Filter; label: string }> = [
    { id: 'all', label: uk ? 'Усі' : 'Все' },
    { id: 'services', label: uk ? 'Послуги' : 'Услуги' },
    { id: 'products', label: uk ? 'Товари' : 'Товары' },
  ];

  return (
    <div>
      <div className="mt-4 flex max-w-full min-w-0 gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`tg-chip ${filter === chip.id ? 'tg-chip-on' : ''}`}
          >
            {chip.label}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <p className="mt-4 text-[15px] text-[var(--tg-muted)]">{emptyLabel}</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {filtered.map((card) => (
            <ProductCard key={card.id} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
