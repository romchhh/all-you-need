'use client';

import { useState } from 'react';
import { Phone } from 'lucide-react';

export function RevealPhone({
  phone,
  lang,
  variant = 'button',
  className = '',
  trackEntityType,
  trackEntityId,
}: {
  phone: string;
  lang: string;
  /** lime pill CTA vs text/link style */
  variant?: 'button' | 'row' | 'ghost';
  className?: string;
  trackEntityType?: 'listing' | 'business_profile';
  trackEntityId?: number;
}) {
  const [revealed, setRevealed] = useState(false);
  const uk = lang === 'uk';
  const showLabel = uk ? 'Показати номер' : 'Показать номер';
  const callLabel = uk ? 'Зателефонувати' : 'Позвонить';

  function reveal() {
    setRevealed(true);
    if (trackEntityType && trackEntityId) {
      void fetch('/api/analytics/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType: trackEntityType, entityId: trackEntityId }),
      }).catch(() => {});
    }
  }

  if (revealed) {
    if (variant === 'row') {
      return (
        <a
          href={`tel:${phone}`}
          className={`flex items-center gap-3 py-3 text-[14px] font-medium text-[var(--tg-ink)] hover:text-[var(--tg-olive)] ${className}`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-olive)]">
            <Phone size={15} aria-hidden />
          </span>
          <span className="min-w-0 truncate">{phone}</span>
        </a>
      );
    }
    if (variant === 'ghost') {
      return (
        <a
          href={`tel:${phone}`}
          className={`inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--tg-ink)] hover:text-[var(--tg-olive)] ${className}`}
        >
          <Phone size={15} aria-hidden />
          {phone}
        </a>
      );
    }
    return (
      <a href={`tel:${phone}`} className={`tg-btn-lime h-11 px-5 text-[13px] ${className}`}>
        <Phone size={15} className="text-[var(--tg-ink)]" aria-hidden />
        <span className="text-[var(--tg-ink)]">{phone}</span>
      </a>
    );
  }

  if (variant === 'row') {
    return (
      <button
        type="button"
        onClick={reveal}
        className={`flex w-full items-center gap-3 py-3 text-left text-[14px] font-medium text-[var(--tg-ink)] hover:text-[var(--tg-olive)] ${className}`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-olive)]">
          <Phone size={15} aria-hidden />
        </span>
        <span>{showLabel}</span>
      </button>
    );
  }

  if (variant === 'ghost') {
    return (
      <button
        type="button"
        onClick={reveal}
        className={`inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--tg-olive)] hover:underline ${className}`}
      >
        <Phone size={15} aria-hidden />
        {showLabel}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={reveal}
      className={`tg-btn-lime h-11 px-5 text-[13px] ${className}`}
    >
      <Phone size={15} className="text-[var(--tg-ink)]" aria-hidden />
      <span className="text-[var(--tg-ink)]">{showLabel}</span>
      <span className="sr-only">{callLabel}</span>
    </button>
  );
}
