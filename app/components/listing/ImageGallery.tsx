'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import { buildListingImageUrl } from '@/lib/listings/imageUrl';
import { CachedListingImage } from '@/components/listing/CachedListingImage';
import { ListingAutoCover } from '@/components/listing/ListingAutoCover';
import { useTheme } from '@/contexts/ThemeContext';

interface ImageGalleryProps {
  images: string[];
  title: string;
  description?: string | null;
  listingId?: string | number;
  category?: string | null;
  subcategory?: string | null;
  onImageClick?: (index: number) => void;
}

export const ImageGallery = ({
  images,
  title,
  description,
  listingId = 0,
  category,
  subcategory,
  onImageClick,
}: ImageGalleryProps) => {
  const { isLight } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIndexes, setFailedIndexes] = useState<Set<number>>(new Set());

  const slideBgClass = isLight ? 'bg-white' : 'bg-black';

  const imageUrls = useMemo(() => {
    return images.map((imagePath) => buildListingImageUrl(imagePath));
  }, [images]);

  const usable = useMemo(
    () =>
      imageUrls
        .map((src, index) => ({ src, index, path: images[index] }))
        .filter((row) => Boolean(row.src)),
    [imageUrls, images]
  );

  const allFailed =
    usable.length > 0 && usable.every((row) => failedIndexes.has(row.index));
  const showAutoCoverOnly = usable.length === 0 || allFailed;

  useEffect(() => {
    setActiveIndex(0);
    setFailedIndexes(new Set());
    if (containerRef.current) {
      containerRef.current.scrollLeft = 0;
    }
  }, [JSON.stringify(images)]);

  const onScroll = () => {
    if (!containerRef.current) return;
    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;
    setActiveIndex(Math.round(scrollLeft / width));
  };

  const goToImage = (index: number) => {
    if (!containerRef.current) return;
    const width = containerRef.current.clientWidth;
    containerRef.current.scrollTo({
      left: width * index,
      behavior: 'smooth',
    });
  };

  // Absolute cover не розтягує flex-батька (min-h-0) — потрібен блок у потоці
  if (showAutoCoverOnly) {
    return (
      <div className="relative h-full min-h-[280px] w-full overflow-hidden sm:min-h-[320px] lg:min-h-[360px]">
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
    <div className={`relative h-full min-h-[280px] w-full sm:min-h-[320px] lg:min-h-[360px] ${slideBgClass}`}>
      <div
        ref={containerRef}
        onScroll={onScroll}
        className={`flex h-full min-h-[inherit] w-full snap-x snap-mandatory scroll-smooth overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] ${slideBgClass}`}
        style={{
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {usable.map(({ src, index, path }) => {
          const showCover = failedIndexes.has(index);
          return (
            <div
              key={`${path}-${index}`}
              className={`relative flex h-full min-h-[inherit] w-full shrink-0 snap-start items-center justify-center ${slideBgClass}`}
              style={{ minWidth: '100%' }}
              onClick={() => onImageClick?.(index)}
            >
              {showCover ? (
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
                <CachedListingImage
                  src={src}
                  alt={`${title} ${index + 1}`}
                  className="block h-auto max-h-full w-full max-w-full select-none object-contain"
                  draggable={false}
                  priority={index === 0}
                  fadeIn={false}
                  onError={() => {
                    setFailedIndexes((prev) => {
                      const next = new Set(prev);
                      next.add(index);
                      return next;
                    });
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {usable.length > 1 && (
        <div className="absolute bottom-3 left-0 right-0 z-20 flex justify-center gap-2">
          {usable.map((row, i) => (
            <button
              key={row.index}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goToImage(i);
              }}
              className="h-2 cursor-pointer rounded-full transition-all"
              style={{
                width: i === activeIndex ? 20 : 8,
                background: i === activeIndex ? '#3F5331' : 'rgba(63,83,49,.5)',
              }}
              aria-label={`Перейти до фото ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
