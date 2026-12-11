'use client';

import { telegramUrl } from '@/lib/site';
import type { WebLocale } from '@/locales/ru';

export function MobileTelegramBanner({ t }: { t: WebLocale }) {
  return (
    <a
      href={telegramUrl()}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2.5 bg-[var(--tg-header)] px-3 py-2 text-white md:hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/mini-logo.png"
        alt=""
        className="h-8 w-8 shrink-0 rounded-lg object-cover"
      />
      <span className="min-w-0 flex-1 truncate text-[12px] font-medium leading-snug sm:text-[13px]">
        {t.telegramBanner}
      </span>
      <span className="tg-btn-lime h-8 shrink-0 px-3.5 text-[12px]">
        <span className="text-[var(--tg-ink)]">{t.openShort}</span>
      </span>
    </a>
  );
}
