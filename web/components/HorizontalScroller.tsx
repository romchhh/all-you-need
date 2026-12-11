'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function HorizontalScroller({
  children,
  className = '',
  arrowTopClassName = 'top-[40%]',
  itemGap = 16,
  showProgress = false,
}: {
  children: ReactNode;
  className?: string;
  arrowTopClassName?: string;
  itemGap?: number;
  showProgress?: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [progress, setProgress] = useState({ left: 0, width: 100 });

  function update() {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < max - 8);

    if (showProgress) {
      if (max <= 0) {
        setProgress({ left: 0, width: 100 });
      } else {
        const visible = el.clientWidth / el.scrollWidth;
        const width = Math.max(12, Math.min(100, visible * 100));
        const left = (el.scrollLeft / max) * (100 - width);
        setProgress({ left, width });
      }
    }
  }

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showProgress, children]);

  function scrollByDir(dir: -1 | 1) {
    const el = scroller.current;
    if (!el) return;
    const amount = Math.min(360, Math.max(240, el.clientWidth * 0.72));
    el.scrollBy({ left: dir * amount, behavior: 'smooth' });
  }

  return (
    <div className={`relative min-w-0 ${className}`}>
      {canPrev ? (
        <button
          type="button"
          onClick={() => scrollByDir(-1)}
          className={`absolute left-0 z-10 hidden h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full bg-[var(--tg-slider-btn)]/95 text-[var(--tg-ink)] shadow-[0_4px_16px_rgba(0,0,0,0.12)] md:inline-flex ${arrowTopClassName}`}
          aria-label="Previous"
        >
          <ChevronLeft size={18} />
        </button>
      ) : null}
      {canNext ? (
        <button
          type="button"
          onClick={() => scrollByDir(1)}
          className={`absolute right-0 z-10 hidden h-10 w-10 translate-x-1/2 items-center justify-center rounded-full bg-[var(--tg-slider-btn)]/95 text-[var(--tg-ink)] shadow-[0_4px_16px_rgba(0,0,0,0.12)] md:inline-flex ${arrowTopClassName}`}
          aria-label="Next"
        >
          <ChevronRight size={18} />
        </button>
      ) : null}

      <div
        ref={scroller}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth pb-1 scrollbar-hide"
        style={{ gap: itemGap, WebkitOverflowScrolling: 'touch' }}
      >
        {children}
      </div>

      {showProgress ? (
        <div className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-[var(--tg-border)] sm:mt-5">
          <div
            className="h-full rounded-full bg-[var(--tg-ink)] transition-[margin,width] duration-150 ease-out"
            style={{ width: `${progress.width}%`, marginLeft: `${progress.left}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
