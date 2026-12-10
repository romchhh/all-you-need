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
    <HorizontalScroller arrowTopClassName="top-[76px] sm:top-[98px]" itemGap={14} showProgress>
      {cards.map((card) => (
        <Link
          key={card.id}
          href={withLang(businessHref(card.id, card.name), lang)}
          className="w-[168px] shrink-0 snap-start sm:w-[214px] md:w-[244px] lg:w-[258px]"
        >
          <div className="relative">
            {card.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.coverUrl}
                alt=""
                className="h-[120px] w-full rounded-[16px] object-cover sm:h-[146px] sm:rounded-[18px] md:h-[164px] lg:h-[172px]"
                loading="lazy"
              />
            ) : (
              <div className="h-[120px] w-full rounded-[16px] bg-gradient-to-br from-[var(--tg-olive)] to-[var(--tg-lime)] sm:h-[146px] sm:rounded-[18px] md:h-[164px] lg:h-[172px]" />
            )}
            <span className="absolute bottom-0 left-3 flex h-10 w-10 translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-[12px] font-semibold text-[var(--tg-lime)] ring-[3px] ring-white sm:left-4 sm:h-11 sm:w-11 sm:text-[12px] md:left-5 md:h-12 md:w-12 md:text-[13px]">
              {card.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.logoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                card.initials
              )}
            </span>
          </div>
          <div className="px-0.5 pt-5 sm:pt-6 md:pt-7">
            <h3 className="truncate text-[13px] font-bold leading-tight text-[var(--tg-ink)] sm:text-[15px]">
              {card.name}
            </h3>
            <p className="mt-0.5 truncate text-[11px] text-[var(--tg-muted)] sm:text-[13px]">
              {card.description || '—'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:mt-2 sm:gap-x-2.5 sm:text-[13px]">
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
