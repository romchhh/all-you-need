'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
import { HorizontalScroller } from '@/components/HorizontalScroller';
import { ProductCard } from '@/components/ProductCard';
import { SegmentedControl } from '@/components/SegmentedControl';
import type { WebListingCard } from '@/lib/home';

export function ListingsFeed({
  forYou,
  newest,
  title,
  forYouLabel,
  newLabel,
  viewAll,
}: {
  forYou: WebListingCard[];
  newest: WebListingCard[];
  title: string;
  forYouLabel: string;
  newLabel: string;
  viewAll: string;
}) {
  const [tab, setTab] = useState<'forYou' | 'new'>('forYou');
  const cards = tab === 'forYou' ? forYou : newest;

  return (
    <section className="mt-8 sm:mt-11">
      <div className="mb-3 flex flex-col items-stretch gap-2.5 sm:mb-4 md:items-start">
        <div className="flex w-full items-center justify-between gap-3">
          <h2 className="min-w-0 text-[26px] font-bold leading-tight tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {title}
          </h2>
          <Link
            href="/search"
            className="inline-flex shrink-0 items-center gap-0.5 text-[14px] text-[var(--tg-ink)] hover:opacity-70"
          >
            {viewAll}
            <ArrowDownLeft size={13} className="text-current" aria-hidden />
          </Link>
        </div>

        <SegmentedControl
          value={tab}
          onChange={setTab}
          size="sm"
          fullWidth="mobile"
          options={[
            { value: 'forYou', label: forYouLabel },
            { value: 'new', label: newLabel },
          ]}
        />
      </div>

      {cards.length === 0 ? (
        <p className="py-8 text-[14px] text-[var(--tg-muted)]">—</p>
      ) : (
        <>
          {/* Mobile: 2 cards per row */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:hidden">
            {cards.map((card) => (
              <ProductCard key={`${tab}-m-${card.id}`} card={card} compact />
            ))}
          </div>

          {/* Desktop: horizontal scroller */}
          <div className="hidden md:block">
            <HorizontalScroller arrowTopClassName="top-[110px]" itemGap={16} showProgress>
              {cards.map((card) => (
                <ProductCard
                  key={`${tab}-d-${card.id}`}
                  card={card}
                  compact
                  className="w-[240px] shrink-0 snap-start lg:w-[260px]"
                />
              ))}
            </HorizontalScroller>
          </div>
        </>
      )}
    </section>
  );
}
