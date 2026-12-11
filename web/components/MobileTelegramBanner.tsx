'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { telegramUrl } from '@/lib/site';
import type { WebLocale } from '@/locales/ru';

const DISMISS_KEY = 'tg-mobile-banner-dismissed';

export function MobileTelegramBanner({ t }: { t: WebLocale }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      /* ignore */
    }
    setVisible(true);
  }, []);

  if (!visible) return null;

  function dismiss(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="flex items-center gap-2 bg-[var(--tg-header)] px-3 py-2.5 text-white md:hidden">
      <button
        type="button"
        onClick={dismiss}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/80"
        aria-label="Close"
      >
        <X size={18} strokeWidth={1.75} />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/mini-logo.png"
        alt=""
        className="h-9 w-9 shrink-0 rounded-[10px] object-cover"
      />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[13px] font-bold text-white">{t.telegramBannerTitle}</p>
        <p className="truncate text-[11px] text-white/65">{t.telegramBannerSubtitle}</p>
      </div>
      <a
        href={telegramUrl()}
        target="_blank"
        rel="noreferrer"
        className="tg-btn-lime inline-flex h-8 shrink-0 items-center px-3.5 text-[12px] font-semibold"
      >
        <span className="text-[var(--tg-ink)]">{t.openShort}</span>
      </a>
    </div>
  );
}
