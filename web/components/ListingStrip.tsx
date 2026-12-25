'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ListingAutoCover } from '@/components/ListingAutoCover';
import type { WebListingCard } from '@/lib/home';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';

type Props = {
  title: string;
  cards: WebListingCard[];
  lang: Lang;
  seeAllHref?: string;
  seeAllLabel?: string;
  listingId?: number;
  kind?: 'similar' | 'seller';
};

function StripThumb({ card, lang }: { card: WebListingCard; lang: Lang }) {
  const [imageError, setImageError] = useState(false);
  const showPhoto = Boolean(card.imageUrl) && !imageError;

  useEffect(() => {
    setImageError(false);
  }, [card.id, card.imageUrl]);

  return (
    <Link
      href={withLang(card.href, lang)}
      className="relative h-[5.75rem] w-[5.75rem] shrink-0 overflow-hidden rounded-xl bg-[#eceee8] sm:h-[6.5rem] sm:w-[6.5rem]"
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.imageUrl!}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          onError={() => setImageError(true)}
        />
      ) : (
        <ListingAutoCover
          listingId={card.id}
          title={card.title}
          description={card.description}
          category={card.category}
          subcategory={card.subcategory}
          size="sm"
          layout="fill"
        />
      )}
      {showPhoto ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-1.5 pb-1.5 pt-8">
          <p className="line-clamp-2 text-center text-[9px] font-medium leading-tight text-white sm:text-[10px]">
            {card.title}
          </p>
        </div>
      ) : null}
    </Link>
  );
}

/** Compact horizontal similar / seller listings strip (Mini App parity). */
export function ListingStrip({
  title,
  cards: initialCards,
  lang,
  seeAllHref,
  seeAllLabel,
  listingId,
  kind,
}: Props) {
  const uk = lang === 'uk';
  const [cards, setCards] = useState(initialCards);
  const [busy, setBusy] = useState(false);
  const [hasMore, setHasMore] = useState(Boolean(listingId && kind && initialCards.length >= 12));

  useEffect(() => {
    setCards(initialCards);
    setHasMore(Boolean(listingId && kind && initialCards.length >= 12));
  }, [initialCards, listingId, kind]);

  async function loadMore() {
    if (!listingId || !kind || busy) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/listings/${listingId}/related?kind=${kind}&offset=${cards.length}&limit=12&lang=${lang}`,
      );
      const data = await res.json().catch(() => ({ cards: [] }));
      const next = Array.isArray(data.cards) ? (data.cards as WebListingCard[]) : [];
      setCards((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...next.filter((c) => !seen.has(c.id))];
      });
      setHasMore(next.length >= 12);
    } finally {
      setBusy(false);
    }
  }

  if (cards.length === 0) return null;

  return (
    <section className="mt-10 min-w-0 max-w-full sm:mt-12">
      <div className="mb-3 flex min-w-0 items-end justify-between gap-3">
        <h2 className="min-w-0 text-[22px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
          {title}
        </h2>
        {seeAllHref && seeAllLabel ? (
          <Link
            href={withLang(seeAllHref, lang)}
            className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-[var(--tg-ink)]"
          >
            {seeAllLabel}
          </Link>
        ) : null}
      </div>
      <div className="flex max-w-full gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
        {cards.map((card) => (
          <StripThumb key={card.id} card={card} lang={lang} />
        ))}
        {hasMore ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void loadMore()}
            className="flex h-[5.75rem] w-[5.75rem] shrink-0 items-center justify-center rounded-xl border border-[var(--tg-border)] bg-white px-2 text-center text-[11px] font-semibold text-[var(--tg-olive)] sm:h-[6.5rem] sm:w-[6.5rem]"
          >
            {busy ? (uk ? '…' : '…') : uk ? 'Ще' : 'Ещё'}
          </button>
        ) : null}
      </div>
    </section>
  );
}
