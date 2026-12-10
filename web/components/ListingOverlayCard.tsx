'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MapPin } from 'lucide-react';
import { ListingAutoCover } from '@/components/ListingAutoCover';
import type { WebListingCard } from '@/lib/home';
import { langFromPathname, withLang } from '@/lib/locale-path';

export function ListingOverlayCard({
  card,
  className = '',
}: {
  card: WebListingCard;
  className?: string;
}) {
  const pathname = usePathname();
  const lang = langFromPathname(pathname) || 'ru';
  const href = withLang(card.href, lang);
  const [imageError, setImageError] = useState(false);
  const showPhoto = Boolean(card.imageUrl) && !imageError;

  useEffect(() => {
    setImageError(false);
  }, [card.id, card.imageUrl]);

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
        <p className="truncate text-[11px] font-medium text-white sm:text-[13px]">{card.title}</p>
        <p className="mt-0.5 text-[12px] font-bold text-white sm:text-[14px]">{card.priceLabel}</p>
        <p className="mt-1 flex items-center gap-1 text-[10px] text-white/85 sm:text-[11px]">
          <MapPin size={11} aria-hidden />
          <span className="truncate">{card.city}</span>
        </p>
      </div>
    </Link>
  );
}
