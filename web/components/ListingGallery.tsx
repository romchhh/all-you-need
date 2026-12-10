'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ImageViewModal } from '@/components/ImageViewModal';
import { ListingAutoCover } from '@/components/ListingAutoCover';

type Props = {
  images: string[];
  title: string;
  listingId?: number;
  description?: string | null;
  category?: string | null;
  subcategory?: string | null;
};

/** Swipeable listing gallery + fullscreen lightbox (Mini App parity). */
export function ListingGallery({
  images,
  title,
  listingId = 0,
  description,
  category,
  subcategory,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const count = images.length;
  const allFailed = count > 0 && images.every((_, i) => failed.has(i));
  const showAutoCover = count === 0 || allFailed;

  useEffect(() => {
    setActive(0);
    setLightboxIndex(null);
    setFailed(new Set());
    if (trackRef.current) trackRef.current.scrollLeft = 0;
  }, [images.join('|')]);

  function syncFromScroll() {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    setActive(Math.round(el.scrollLeft / el.clientWidth));
  }

  function goTo(index: number) {
    const el = trackRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(count - 1, index));
    el.scrollTo({ left: el.clientWidth * next, behavior: 'smooth' });
    setActive(next);
  }

  if (showAutoCover) {
    return (
      <div className="relative aspect-[4/3] overflow-hidden rounded-[24px]">
        <ListingAutoCover
          listingId={listingId}
          title={title}
          description={description}
          category={category}
          subcategory={subcategory}
          size="lg"
          layout="fill"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-[24px] bg-[#eceee8]">
        <div
          ref={trackRef}
          onScroll={syncFromScroll}
          className="flex aspect-[4/3] w-full snap-x snap-mandatory overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              className="relative flex h-full w-full shrink-0 snap-start cursor-zoom-in items-center justify-center bg-[#eceee8]"
              style={{ minWidth: '100%' }}
              onClick={() => setLightboxIndex(index)}
              aria-label={`${title} ${index + 1}`}
            >
              {failed.has(index) ? (
                <ListingAutoCover
                  listingId={listingId}
                  title={title}
                  description={description}
                  category={category}
                  subcategory={subcategory}
                  size="lg"
                  layout="fill"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={`${title} ${index + 1}`}
                  className="max-h-full max-w-full select-none object-contain"
                  draggable={false}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  onError={() =>
                    setFailed((prev) => {
                      const next = new Set(prev);
                      next.add(index);
                      return next;
                    })
                  }
                />
              )}
            </button>
          ))}
        </div>

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goTo(active - 1);
              }}
              disabled={active <= 0}
              className="absolute left-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/5 bg-white/90 text-[var(--tg-ink)] shadow-sm disabled:opacity-30 sm:flex"
              aria-label="Previous photo"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goTo(active + 1);
              }}
              disabled={active >= count - 1}
              className="absolute right-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/5 bg-white/90 text-[var(--tg-ink)] shadow-sm disabled:opacity-30 sm:flex"
              aria-label="Next photo"
            >
              <ChevronRight size={20} />
            </button>

            <div className="pointer-events-none absolute bottom-3 left-0 right-0 z-10 flex justify-center gap-1.5">
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goTo(i);
                  }}
                  className="pointer-events-auto h-2 rounded-full transition-all"
                  style={{
                    width: i === active ? 20 : 8,
                    background: i === active ? '#3F5331' : 'rgba(63,83,49,.45)',
                  }}
                  aria-label={`Photo ${i + 1}`}
                />
              ))}
            </div>

            <div className="absolute right-3 top-3 z-10 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white tabular-nums">
              {active + 1}/{count}
            </div>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide">
          {images.map((src, index) => (
            <button
              key={`thumb-${src}-${index}`}
              type="button"
              onClick={() => {
                goTo(index);
                setLightboxIndex(index);
              }}
              className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl ring-2 transition ${
                index === active
                  ? 'ring-[var(--tg-olive)]'
                  : 'ring-transparent opacity-80 hover:opacity-100'
              }`}
              aria-label={`Show photo ${index + 1}`}
              aria-current={index === active}
            >
              {failed.has(index) ? (
                <ListingAutoCover
                  listingId={listingId}
                  title={title}
                  description={description}
                  category={category}
                  subcategory={subcategory}
                  size="sm"
                  layout="fill"
                  showTitle={false}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
              )}
            </button>
          ))}
        </div>
      ) : null}

      <ImageViewModal
        isOpen={lightboxIndex != null}
        images={images}
        initialIndex={lightboxIndex ?? 0}
        alt={title}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
