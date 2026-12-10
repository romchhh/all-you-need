import Link from 'next/link';
import { MapPin } from 'lucide-react';
import type { WebListingCard } from '@/lib/home';

export function ListingOverlayCard({
  card,
  className = '',
}: {
  card: WebListingCard;
  className?: string;
}) {
  return (
    <Link
      href={card.href}
      className={`relative block overflow-hidden rounded-xl bg-[#eceee8] sm:rounded-2xl ${className}`}
    >
      {card.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      ) : null}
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
