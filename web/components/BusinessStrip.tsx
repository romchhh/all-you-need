'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MapPin, Star } from 'lucide-react';
import { HorizontalScroller } from '@/components/HorizontalScroller';
import type { WebBusinessCard } from '@/lib/home';
import { langFromPathname, withLang } from '@/lib/locale-path';
import { businessHref } from '@/lib/urls';

export function BusinessStrip({
  cards,
  reviewsWord,
}: {
  cards: WebBusinessCard[];
  reviewsWord: string;
}) {
  const pathname = usePathname();
  const lang = langFromPathname(pathname) || 'ru';

  if (cards.length === 0) return null;

  return (
    <HorizontalScroller arrowTopClassName="top-[72px] sm:top-[92px]" itemGap={12} showProgress>
      {cards.map((card) => (
        <Link
          key={card.id}
          href={withLang(businessHref(card.id, card.name), lang)}
          className="w-[156px] shrink-0 snap-start sm:w-[220px] md:w-[260px] lg:w-[280px]"
        >
          <div className="relative">
            {card.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.coverUrl}
                alt=""
                className="h-[112px] w-full rounded-[16px] object-cover sm:h-[148px] sm:rounded-[20px] md:h-[176px] lg:h-[188px]"
                loading="lazy"
              />
            ) : (
              <div className="h-[112px] w-full rounded-[16px] bg-gradient-to-br from-[var(--tg-olive)] to-[var(--tg-lime)] sm:h-[148px] sm:rounded-[20px] md:h-[176px] lg:h-[188px]" />
            )}
            <span className="absolute bottom-0 left-3 flex h-10 w-10 translate-y-1/2 items-center justify-center rounded-full bg-[var(--tg-header)] text-[12px] font-semibold text-[var(--tg-lime)] ring-[3px] ring-white sm:left-5 sm:h-12 sm:w-12 sm:text-[13px] md:left-6 md:h-14 md:w-14 md:text-[14px]">
              {card.initials}
            </span>
          </div>
          <div className="px-0.5 pt-6 sm:pt-8 md:pt-9">
            <h3 className="truncate text-[13px] font-bold leading-tight text-[var(--tg-ink)] sm:text-[15px] md:text-[16px]">
              {card.name}
            </h3>
            <p className="mt-1 truncate text-[11px] text-[var(--tg-muted)] sm:text-[13px]">
              {card.description || '—'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:mt-2.5 sm:gap-x-3 sm:text-[12px]">
              <span className="inline-flex min-w-0 items-center gap-1 text-[var(--tg-ink)]">
                <MapPin size={12} className="shrink-0 text-[var(--tg-muted)]" aria-hidden />
                <span className="truncate">{card.city}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[var(--tg-ink)]">
                <Star
                  size={12}
                  className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                  aria-hidden
                />
                <span className="font-medium">{card.rating.toFixed(1)}</span>
                <span className="hidden text-[var(--tg-muted)] sm:inline">
                  ({card.reviewsCount} {reviewsWord})
                </span>
              </span>
            </div>
          </div>
        </Link>
      ))}
    </HorizontalScroller>
  );
}
