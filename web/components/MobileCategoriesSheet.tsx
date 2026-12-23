'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowDownLeft, X } from 'lucide-react';
import { CATEGORY_MENU } from '@/lib/category-menu';
import { formatSubcategoryLabel } from '@/lib/listing-labels';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

type MenuStats = {
  total: number;
  byId: Record<string, { count: number; images: string[] }>;
};

function formatCount(n: number, lang: Lang): string {
  return n.toLocaleString(lang === 'uk' ? 'uk-UA' : 'ru-RU');
}

export function MobileCategoriesSheet({
  open,
  onClose,
  lang,
  t,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  t: WebLocale;
}) {
  const [stats, setStats] = useState<MenuStats | null>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const city =
      new URLSearchParams(window.location.search).get('city') ||
      decodeURIComponent((document.cookie.match(/(?:^|; )tg_city=([^;]*)/) || [])[1] || '');
    fetch(city ? `/api/categories/menu?city=${encodeURIComponent(city)}` : '/api/categories/menu')
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.byId) setStats(data as MenuStats);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[85] flex flex-col bg-white md:hidden">
      <div className="flex items-center justify-between px-3.5 pb-1.5 pt-3">
        <h2 className="text-[20px] font-bold tracking-tight text-[var(--tg-ink)]">
          {t.allCategories}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-ink)]"
          aria-label="Close"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 pb-8">
        <Link
          href={withLang('/search', lang)}
          onClick={onClose}
          className="tg-btn-lime mt-1 flex h-10 w-full items-center justify-between px-4 text-[13px] font-semibold"
        >
          <span className="inline-flex items-center gap-1.5 text-[var(--tg-ink)]">
            {t.allListings}
            <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
          </span>
          <span className="text-[var(--tg-ink)]/70">
            {formatCount(stats?.total ?? 0, lang)}
          </span>
        </Link>

        <div className="mt-1">
          {CATEGORY_MENU.map((cat) => {
            const title =
              cat.id === 'free' ? t.freeCategory : t.categories[cat.id as keyof WebLocale['categories']];
            const href = withLang(cat.href, lang);
            const count = stats?.byId?.[cat.id]?.count ?? 0;

            return (
              <section
                key={cat.id}
                className="border-b border-[var(--tg-border)] py-3 last:border-b-0"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <Link
                    href={href}
                    onClick={onClose}
                    className="text-[14px] font-bold tracking-tight text-[var(--tg-ink)]"
                  >
                    {title}
                  </Link>
                  <span className="shrink-0 text-[12px] tabular-nums text-[var(--tg-muted)]">
                    {formatCount(count, lang)}
                  </span>
                </div>
                {cat.subs.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {cat.subs.map((sub) => {
                      const label = formatSubcategoryLabel(sub.id, lang) || sub.id;
                      const subHref = `${href}${href.includes('?') ? '&' : '?'}sub=${encodeURIComponent(sub.id)}`;
                      return (
                        <Link
                          key={sub.id}
                          href={subHref}
                          onClick={onClose}
                          className="inline-flex rounded-full bg-[var(--tg-surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--tg-ink)]"
                        >
                          {label}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
