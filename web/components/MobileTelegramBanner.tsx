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
    <div className="flex h-[62px] items-center gap-2.5 bg-[#141414] px-3.5 text-white md:hidden">
      <button
        type="button"
        onClick={dismiss}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-white/75"
        aria-label="Close"
      >
        <X size={18} strokeWidth={1.6} />
      </button>
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[11px] border border-white/10 bg-[#1a1a1a]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/mini-logo.png" alt="" className="h-full w-full object-cover" />
      </span>
      <div className="min-w-0 flex-1 leading-[1.15]">
        <p className="truncate text-[14px] font-bold tracking-[-0.01em] text-white">{t.telegramBannerTitle}</p>
        <p className="mt-0.5 truncate text-[12px] text-white/55">{t.telegramBannerSubtitle}</p>
      </div>
      <a
        href={telegramUrl()}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-9 shrink-0 items-center rounded-full bg-[var(--tg-lime)] px-4 text-[13px] font-semibold text-[var(--tg-ink)]"
      >
        {t.openShort}
      </a>
    </div>
  );
}
