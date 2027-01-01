'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Clock3, Eye, Heart, MapPin } from 'lucide-react';
import { ListingAutoCover } from '@/components/ListingAutoCover';
import { useLang } from '@/components/LocaleProvider';
import type { WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';
import { formatListingStatus, formatPromotionLabel } from '@/lib/listing-status';
import { isGuestFavorited, toggleGuestFavorite } from '@/lib/guest-favorites';

type Props = {
  card: WebListingCard;
  className?: string;
  initialFavorited?: boolean;
  compact?: boolean;
  hidePublicStatus?: boolean;
  requirePhoto?: boolean;
};

export function ProductCard({
  card,
  className = '',
  initialFavorited,
  compact = false,
  hidePublicStatus = false,
  requirePhoto = false,
}: Props) {
  const router = useRouter();
  const lang = useLang();
  const href = withLang(card.href, lang);
  const [favorited, setFavorited] = useState(!!(initialFavorited ?? card.favorited));
  const [busy, setBusy] = useState(false);
  const [imageError, setImageError] = useState(false);
  const showPhoto = Boolean(card.imageUrl) && !imageError;
  const promo = formatPromotionLabel(card.promotionType, lang, card.promotionEnds);
  const showStatus =
    !hidePublicStatus && card.status && card.status !== 'active' && card.status !== 'approved';

  useEffect(() => {
    setImageError(false);
  }, [card.id, card.imageUrl]);

  useEffect(() => {
    if (initialFavorited ?? card.favorited) {
      setFavorited(true);
      return;
    }
    setFavorited(isGuestFavorited(card.id));
  }, [card.id, card.favorited, initialFavorited]);

  if (requirePhoto && !showPhoto) return null;

  async function onFavorite(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    const prev = favorited;
    setFavorited(!prev);
    try {
      const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: card.id }),
      });
      if (res.status === 401) {
        setFavorited(toggleGuestFavorite(card.id));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setFavorited(prev);
        return;
      }
      setFavorited(!!data.favorited);
      router.refresh();
    } catch {
      setFavorited(prev);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Link
      href={href}
      className={`group flex w-full min-w-0 flex-col overflow-hidden rounded-[18px] border border-[#E5E5E5] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[var(--tg-olive)]/25 hover:shadow-[0_10px_28px_rgba(30,32,29,0.08)] sm:rounded-[24px] ${className}`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[#F2F2F2]">
        {showPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.imageUrl!}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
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
            size="md"
            layout="fill"
          />
        )}
        <button
          type="button"
          onClick={onFavorite}
          disabled={busy}
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-black shadow-sm transition hover:bg-[var(--tg-lime-soft)] disabled:opacity-60 sm:right-3 sm:top-3 sm:h-9 sm:w-9"
          aria-label={lang === 'uk' ? 'Обране' : 'Избранное'}
          aria-pressed={favorited}
        >
          <Heart
            size={14}
            strokeWidth={1.75}
            className={favorited ? 'fill-[var(--tg-olive)] text-[var(--tg-olive)]' : ''}
          />
        </button>
        {showStatus ? (
          <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white sm:left-3 sm:top-3">
            {formatListingStatus(card.status, lang)}
          </span>
        ) : promo ? (
          <span className="absolute left-2 top-2 rounded-full bg-[var(--tg-lime)] px-2 py-0.5 text-[10px] font-semibold text-[var(--tg-ink)] sm:left-3 sm:top-3">
            {promo}
          </span>
        ) : card.profileType === 'business' ? (
          <span className="absolute left-2 top-2 rounded-full bg-[var(--tg-header)] px-2 py-0.5 text-[10px] font-semibold text-[var(--tg-lime)] sm:left-3 sm:top-3">
            {lang === 'uk' ? 'Бізнес' : 'Бизнес'}
          </span>
        ) : null}
      </div>

      <div className="relative z-[1] -mt-3 rounded-t-[16px] border border-[#E5E5E5] bg-white px-2.5 py-2.5 sm:-mt-4 sm:rounded-t-[20px] sm:px-4 sm:py-3.5">
        <p
          className={`font-bold leading-none tracking-tight text-black ${
            compact ? 'text-[15px] sm:text-[17px]' : 'text-[15px] sm:text-[17px]'
          }`}
        >
          {card.priceLabel}
        </p>
        <p
          className={`mt-1.5 line-clamp-2 min-h-[2.4em] font-semibold leading-snug text-black sm:mt-2 ${
            compact ? 'text-[13px] sm:text-[14px]' : 'text-[13px] sm:text-[14px]'
          }`}
        >
          {card.title}
        </p>
        <div
          className={`mt-2 flex min-w-0 items-center gap-2 leading-none text-[#8A8A8A] sm:mt-2.5 sm:gap-3 ${
            compact ? 'text-[11px] sm:text-[12px]' : 'text-[11px] sm:text-[12px]'
          }`}
        >
          <span className="inline-flex min-w-0 max-w-[48%] items-center gap-0.5 sm:gap-1">
            <MapPin size={11} strokeWidth={1.7} className="shrink-0 sm:h-[13px] sm:w-[13px]" aria-hidden />
            <span className="truncate">{card.city}</span>
          </span>
          {card.timeAgo ? (
            <span className="inline-flex min-w-0 flex-1 items-center gap-0.5 sm:gap-1">
              <Clock3 size={11} strokeWidth={1.7} className="shrink-0 sm:h-[13px] sm:w-[13px]" aria-hidden />
              <span className="truncate">{card.timeAgo}</span>
            </span>
          ) : null}
          {card.views != null && card.views > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-0.5">
              <Eye size={11} strokeWidth={1.7} aria-hidden />
              {card.views}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
