'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { ListingAutoCover } from '@/components/ListingAutoCover';
import { useLang } from '@/components/LocaleProvider';
import type { WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';

export function ListingOverlayCard({
  card,
  className = '',
  requirePhoto = false,
}: {
  card: WebListingCard;
  className?: string;
  requirePhoto?: boolean;
}) {
  const lang = useLang();
  const href = withLang(card.href, lang);
  const [imageError, setImageError] = useState(false);
  const showPhoto = Boolean(card.imageUrl) && !imageError;

  useEffect(() => {
    setImageError(false);
  }, [card.id, card.imageUrl]);

  if (requirePhoto && !showPhoto) return null;

  return (
    <Link
      href={href}
      className={`relative block overflow-hidden rounded-xl bg-[#eceee8] sm:rounded-2xl ${className}`}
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
          showTitle={false}
        />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2.5 pb-2.5 pt-8 sm:px-3 sm:pb-3 sm:pt-10">
        <p className="truncate text-[12px] font-medium text-white sm:text-[14px]">{card.title}</p>
        <p className="mt-0.5 text-[13px] font-bold text-white sm:text-[15px]">{card.priceLabel}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-white/85 sm:text-[12px]">
          <MapPin size={12} aria-hidden />
          <span className="truncate">{card.city}</span>
        </p>
      </div>
    </Link>
  );
}
