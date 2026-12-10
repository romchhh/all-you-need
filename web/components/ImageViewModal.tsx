'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

type Props = {
  isOpen: boolean;
  images: string[];
  initialIndex?: number;
  alt: string;
  onClose: () => void;
};

/** Fullscreen flex lightbox (Mini App ImageViewModal parity). */
export function ImageViewModal({
  isOpen,
  images,
  initialIndex = 0,
  alt,
  onClose,
}: Props) {
  const [index, setIndex] = useState(initialIndex);
  const [error, setError] = useState(false);
  const [mounted, setMounted] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!isOpen) return;
    setIndex(initialIndex);
    setError(false);
  }, [isOpen, initialIndex]);

  useEffect(() => {
    setError(false);
  }, [index]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && images.length > 1) {
        setIndex((i) => (i + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setIndex((i) => (i - 1 + images.length) % images.length);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, images.length, onClose]);

  if (!isOpen || images.length === 0 || !mounted) return null;

  function next() {
    if (images.length > 1) setIndex((i) => (i + 1) % images.length);
  }
  function prev() {
    if (images.length > 1) setIndex((i) => (i - 1 + images.length) % images.length);
  }

  function onTouchStart(e: React.TouchEvent) {
    touchEndX.current = null;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }

  function onTouchMove(e: React.TouchEvent) {
    if (touchStartX.current == null || touchStartY.current == null) return;
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    touchEndX.current = currentX;
    const absX = Math.abs(currentX - touchStartX.current);
    const absY = Math.abs(currentY - touchStartY.current);
    if ((absX > absY * 2 && absX > 10) || absY > 5) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function onTouchEnd() {
    if (touchStartX.current == null || touchEndX.current == null) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }
    const distance = touchEndX.current - touchStartX.current;
    if (distance < -50) next();
    else if (distance > 50) prev();
    touchStartX.current = null;
    touchEndX.current = null;
    touchStartY.current = null;
  }

  const modal = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black"
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      style={{
        touchAction: 'none',
        width: '100vw',
        height: '100dvh',
        paddingTop: 'max(env(safe-area-inset-top,0px),8px)',
        paddingBottom: 'max(env(safe-area-inset-bottom,0px),8px)',
        paddingLeft: 'max(env(safe-area-inset-left,0px),8px)',
        paddingRight: 'max(env(safe-area-inset-right,0px),8px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-[max(env(safe-area-inset-top,0px),1rem)] z-[100000] flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white backdrop-blur-sm hover:bg-white/10"
        aria-label="Close"
      >
        <X size={20} strokeWidth={2.25} />
      </button>

      {images.length > 1 ? (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            className="absolute left-3 top-1/2 z-[100000] flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#1C1C1C] text-white backdrop-blur-sm hover:bg-white/10"
            aria-label="Previous photo"
          >
            <ChevronLeft size={24} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="absolute right-3 top-1/2 z-[100000] flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#1C1C1C] text-white backdrop-blur-sm hover:bg-white/10"
            aria-label="Next photo"
          >
            <ChevronRight size={24} />
          </button>
          <div className="pointer-events-none absolute bottom-[max(env(safe-area-inset-bottom,0px),1rem)] left-0 right-0 z-[100000] text-center text-[13px] font-semibold tabular-nums text-white/90">
            {index + 1} / {images.length}
          </div>
        </>
      ) : null}

      <div
        className="flex h-full w-full max-h-full max-w-full items-center justify-center px-12"
        onClick={(e) => e.stopPropagation()}
      >
        {error ? (
          <p className="px-4 text-center text-white/70">Image failed to load</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={images[index]}
            alt={`${alt} — ${index + 1}`}
            className="max-h-full max-w-full object-contain"
            style={{
              maxHeight:
                'calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 24px)',
            }}
            onClick={(e) => e.stopPropagation()}
            onError={() => setError(true)}
            draggable={false}
          />
        )}
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
