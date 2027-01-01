'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { HorizontalScroller } from '@/components/HorizontalScroller';
import { ProductCard } from '@/components/ProductCard';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useLang } from '@/components/LocaleProvider';
import type { WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';

export function ListingsFeed({
  forYou,
  newest,
  title,
  forYouLabel,
  newLabel,
  viewAll,
  cityScoped = false,
}: {
  forYou: WebListingCard[];
  newest: WebListingCard[];
  title: string;
  forYouLabel: string;
  newLabel: string;
  viewAll: string;
  cityScoped?: boolean;
}) {
  const lang = useLang();
  const [tab, setTab] = useState<'forYou' | 'new'>('forYou');
  const cards = (tab === 'forYou' ? forYou : newest).filter((card) => Boolean(card.imageUrl));
  const uk = lang === 'uk';

  return (
    <section className="mt-8 sm:mt-11">
      <div className="mb-3 flex flex-col items-stretch gap-2.5 sm:mb-4 md:items-start">
        <div className="flex w-full items-center justify-between gap-3">
          <h2 className="min-w-0 text-[26px] font-bold leading-tight tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {title}
          </h2>
          <Link
            href={withLang('/search', lang)}
            className="inline-flex shrink-0 items-center gap-0.5 text-[14px] text-[var(--tg-ink)] hover:opacity-70"
          >
            {viewAll}
            <ArrowUpRight size={14} className="text-current" aria-hidden />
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
        <div className="rounded-[22px] border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-5 py-10 text-center">
          <p className="text-[14px] text-[var(--tg-muted)]">
            {cityScoped
              ? uk
                ? 'Поки немає оголошень у цьому місті.'
                : 'Пока нет объявлений в этом городе.'
              : uk
                ? 'Поки немає опублікованих оголошень.'
                : 'Пока нет опубликованных объявлений.'}
          </p>
          <Link
            href={withLang('/search', lang)}
            className="mt-4 inline-flex rounded-full bg-[var(--tg-lime)] px-4 py-2 text-[13px] font-semibold text-[var(--tg-ink)]"
          >
            {uk ? 'Дивитись усі оголошення' : 'Смотреть все объявления'}
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:hidden">
            {cards.map((card) => (
              <ProductCard key={`${tab}-m-${card.id}`} card={card} compact requirePhoto />
            ))}
          </div>

          <div className="hidden md:block">
            <HorizontalScroller arrowTopClassName="top-[110px]" itemGap={16} showProgress>
              {cards.map((card) => (
                <ProductCard
                  key={`${tab}-d-${card.id}`}
                  card={card}
                  compact
                  requirePhoto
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
