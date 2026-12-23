'use client';

import Link from 'next/link';
import { MapPin, Star } from 'lucide-react';
import { BusinessCover } from '@/components/BusinessCover';
import { HorizontalScroller } from '@/components/HorizontalScroller';
import { useLang } from '@/components/LocaleProvider';
import type { WebBusinessCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';
import { businessHref } from '@/lib/urls';
import { reviewsCountLabel } from '@/lib/catalog-filters';

export function BusinessStrip({
  cards,
  allGermany = false,
}: {
  cards: WebBusinessCard[];
  lang?: string;
  allGermany?: boolean;
}) {
  const lang = useLang();

  if (cards.length === 0) {
    return (
      <div className="rounded-[22px] border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-5 py-8 text-center">
        <p className="text-[14px] text-[var(--tg-muted)]">
          {allGermany
            ? lang === 'uk'
              ? 'Поки немає опублікованих бізнес-профілів.'
              : 'Пока нет опубликованных бизнес-профилей.'
            : lang === 'uk'
              ? 'У цьому місті поки немає бізнес-профілів.'
              : 'В этом городе пока нет бизнес-профилей.'}
        </p>
      </div>
    );
  }

  return (
    <HorizontalScroller arrowTopClassName="top-[76px] sm:top-[98px]" itemGap={12} showProgress>
      {cards.map((card) => (
        <Link
          key={card.id}
          href={withLang(businessHref(card.id, card.name), lang)}
          className="w-[188px] shrink-0 snap-start sm:w-[214px] md:w-[244px] lg:w-[258px]"
        >
          <div className="relative">
            <BusinessCover
              src={card.coverUrl}
              className="h-[132px] w-full rounded-[18px] object-cover sm:h-[146px] sm:rounded-[18px] md:h-[164px] lg:h-[172px]"
            />
            <span className="absolute bottom-0 left-3 flex h-10 w-10 translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-[12px] font-semibold text-white ring-[3px] ring-white sm:left-4 sm:h-11 sm:w-11 md:left-5 md:h-12 md:w-12 md:text-[13px] lg:text-[var(--tg-lime)]">
              {card.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.logoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                card.initials
              )}
            </span>
          </div>
          <div className="px-0.5 pt-6 md:pt-7">
            <h3 className="truncate text-[15px] font-bold leading-tight text-[var(--tg-ink)] sm:text-[16px] md:text-[17px]">
              {card.name}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[var(--tg-muted)] sm:text-[13px]">
              {card.description || '—'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] sm:mt-2 sm:gap-x-2.5 sm:text-[13px]">
              <span className="inline-flex min-w-0 items-center gap-1 text-[var(--tg-ink)]">
                <MapPin size={12} className="shrink-0 text-[var(--tg-muted)]" aria-hidden />
                <span className="truncate">{card.city}</span>
              </span>
              {card.reviewsCount > 0 ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-[var(--tg-ink)]">
                  <Star
                    size={12}
                    className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                    aria-hidden
                  />
                  <span className="font-medium">{card.rating.toFixed(1)}</span>
                  <span className="hidden text-[var(--tg-muted)] sm:inline">
                    ({card.reviewsCount} {reviewsCountLabel(card.reviewsCount, lang)})
                  </span>
                </span>
              ) : null}
            </div>
          </div>
        </Link>
      ))}
    </HorizontalScroller>
  );
}
