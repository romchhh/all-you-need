'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { CATEGORY_MENU, findMenuCategory, type MenuCategory } from '@/lib/category-menu';
import { formatSubcategoryLabel } from '@/lib/listing-labels';
import type { Lang } from '@/lib/i18n';
import { stripLocalePrefix, withLang } from '@/lib/locale-path';
import { usePathname } from 'next/navigation';
import type { WebLocale } from '@/locales/ru';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

type MenuStats = {
  total: number;
  byId: Record<string, { count: number; images: string[] }>;
};

type OpenState = 'all' | string | null;

function formatCount(n: number, lang: Lang): string {
  return n.toLocaleString(lang === 'uk' ? 'uk-UA' : 'ru-RU');
}

function categoryTitle(cat: MenuCategory, t: WebLocale): string {
  if (cat.id === 'free') return t.freeCategory;
  return t.categories[cat.id];
}

function FeaturedCard({
  title,
  countLabel,
  cta,
  href,
  imageUrl,
}: {
  title: string;
  countLabel: string;
  cta: string;
  href: string;
  imageUrl?: string | null;
}) {
  return (
    <Link
      href={href}
      className="relative flex min-h-[240px] w-[220px] shrink-0 flex-col justify-end overflow-hidden rounded-[18px] self-start lg:min-h-[280px] lg:w-[260px]"
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--tg-olive)] via-[var(--tg-header)] to-[#151714]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
      <div className="relative z-[1] p-4 lg:p-5">
        <p className="text-[20px] font-bold leading-tight tracking-tight text-white lg:text-[22px]">
          {title}
        </p>
        <p className="mt-1.5 text-[14px] text-white/80">{countLabel}</p>
        <span className="tg-btn-lime mt-3.5 inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px]">
          <span className="text-[var(--tg-ink)]">{cta}</span>
          <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

export function CategoriesNav({ lang, t }: { lang: Lang; t: WebLocale }) {
  const [open, setOpen] = useState<OpenState>(null);
  const [stats, setStats] = useState<MenuStats | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useBodyScrollLock(open !== null);

  const clearClose = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearClose();
    closeTimer.current = setTimeout(() => setOpen(null), 140);
  }, [clearClose]);

  const openPanel = useCallback(
    (next: OpenState) => {
      clearClose();
      setOpen(next);
    },
    [clearClose],
  );

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(null);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function scrollNav(dir: 1 | -1) {
    navRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  }

  const activeCat = open && open !== 'all' ? findMenuCategory(open) : null;
  const allHref = withLang('/categories', lang);
  const listingsHref = withLang('/search', lang);

  return (
    <div
      className="relative hidden border-b border-[var(--tg-border)] bg-white md:block"
      onMouseLeave={scheduleClose}
    >
      <div className="tg-container relative">
        <div
          ref={navRef}
          className="-mx-[var(--tg-gutter)] flex h-11 items-center gap-0.5 overflow-x-auto px-[var(--tg-gutter)] scrollbar-hide"
          onMouseEnter={clearClose}
        >
          <button
            type="button"
            onMouseEnter={() => openPanel('all')}
            onFocus={() => openPanel('all')}
            onClick={() => openPanel(open === 'all' ? null : 'all')}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-[var(--tg-cat-ink)] transition-colors ${
              open === 'all'
                ? 'bg-[var(--tg-lime-hover)]'
                : 'bg-[var(--tg-cat)] hover:bg-[var(--tg-lime-hover)]'
            }`}
          >
            <LayoutGrid size={13} aria-hidden />
            {t.allCategories}
          </button>

          {CATEGORY_MENU.filter((c) => c.id !== 'free').map((item) => {
            const active = open === item.id;
            return (
              <div
                key={item.id}
                className="relative shrink-0"
                onMouseEnter={() => openPanel(item.id)}
              >
                <Link
                  href={withLang(item.href, lang)}
                  className={`inline-flex h-8 items-center rounded-full px-2.5 text-[12px] transition-colors ${
                    active
                      ? 'bg-[var(--tg-surface)] font-semibold text-[var(--tg-ink)]'
                      : 'font-medium text-[var(--tg-ink)]/80 hover:bg-[var(--tg-surface)] hover:text-[var(--tg-ink)]'
                  }`}
                  onFocus={() => openPanel(item.id)}
                >
                  {categoryTitle(item, t)}
                </Link>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="scroll"
          onClick={() => scrollNav(1)}
          className="absolute right-2 top-1/2 z-[2] hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[var(--tg-ink)] shadow-sm ring-1 ring-[var(--tg-border)] lg:inline-flex"
        >
          <ChevronRight size={15} />
        </button>
      </div>

      {open ? (
        <div
          ref={panelRef}
          className="absolute inset-x-0 top-full z-40 border-b border-[var(--tg-border)] bg-white shadow-[0_18px_40px_rgba(19,19,19,0.12)]"
          onMouseEnter={clearClose}
        >
          <div className="tg-container py-3.5 lg:py-4">
            {open === 'all' ? (
              <div className="flex items-start gap-4 lg:gap-5">
                <FeaturedCard
                  title={t.allCategories}
                  countLabel={`${formatCount(stats?.total ?? 0, lang)} ${t.listingsWord}`}
                  cta={t.viewAllListings}
                  href={listingsHref}
                  imageUrl={stats?.byId?.electronics?.images?.[0] || stats?.byId?.home?.images?.[0]}
                />
                <div className="min-w-0 flex-1 columns-2 gap-x-5 gap-y-0 sm:columns-3 lg:columns-4 xl:columns-5 2xl:columns-6">
                  {CATEGORY_MENU.map((cat) => {
                    const title = categoryTitle(cat, t);
                    const href = withLang(cat.href, lang);
                    return (
                      <div key={cat.id} className="mb-3 break-inside-avoid">
                        <Link
                          href={href}
                          className="text-[14px] font-bold tracking-tight text-[var(--tg-ink)] hover:opacity-70"
                          onClick={() => setOpen(null)}
                        >
                          {title}
                        </Link>
                        {cat.subs.length > 0 ? (
                          <ul className="mt-1 space-y-0.5">
                            {cat.subs.map((sub) => {
                              const label = formatSubcategoryLabel(sub.id, lang) || sub.id;
                              const subHref = `${href}${href.includes('?') ? '&' : '?'}sub=${encodeURIComponent(sub.id)}`;
                              return (
                                <li key={sub.id}>
                                  <Link
                                    href={subHref}
                                    className="text-[13px] leading-snug text-[#6b6b6b] transition-colors hover:text-[var(--tg-ink)]"
                                    onClick={() => setOpen(null)}
                                  >
                                    {label}
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : activeCat ? (
              <div className="flex items-start gap-4 lg:gap-5">
                <FeaturedCard
                  title={categoryTitle(activeCat, t)}
                  countLabel={`${formatCount(stats?.byId?.[activeCat.id]?.count ?? 0, lang)} ${t.listingsWord}`}
                  cta={t.viewAllListings}
                  href={withLang(activeCat.href, lang)}
                  imageUrl={stats?.byId?.[activeCat.id]?.images?.[0]}
                />
                <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {activeCat.subs.map((sub) => {
                    const label = formatSubcategoryLabel(sub.id, lang) || sub.id;
                    const href = `${withLang(activeCat.href, lang)}?sub=${encodeURIComponent(sub.id)}`;
                    return (
                      <div key={sub.id}>
                        <Link
                          href={href}
                          className="text-[14px] font-bold tracking-tight text-[var(--tg-ink)] hover:opacity-70"
                          onClick={() => setOpen(null)}
                        >
                          {label}
                        </Link>
                      </div>
                    );
                  })}
                  {activeCat.subs.length === 0 ? (
                    <Link
                      href={withLang(activeCat.href, lang)}
                      className="text-[13px] font-bold text-[var(--tg-ink)]"
                      onClick={() => setOpen(null)}
                    >
                      {t.viewAllListings}
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="sr-only">
        <Link href={allHref}>{t.allCategories}</Link>
      </div>
    </div>
  );
}

/** Compact category strip for mobile — opens categories sheet. */
export function CategoriesNavMobile({
  lang,
  t,
  categoriesActive = false,
  onOpenCategories,
}: {
  lang: Lang;
  t: WebLocale;
  categoriesActive?: boolean;
  onOpenCategories?: () => void;
}) {
  const navRef = useRef<HTMLDivElement>(null);
  const pathname = stripLocalePrefix(usePathname() || '/');
  const activeSlug = pathname.startsWith('/c/') ? pathname.slice(3).split('/')[0] : '';

  return (
    <nav className="border-b border-[var(--tg-border)] bg-white md:hidden">
      <div className="relative px-0">
        <div
          ref={navRef}
          className="flex h-12 items-center gap-0.5 overflow-x-auto px-4 scrollbar-hide"
        >
          <div className="relative mr-1 flex h-12 shrink-0 items-center">
            <button
              type="button"
              onClick={() => onOpenCategories?.()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--tg-cat)] px-3 text-[13px] font-semibold text-[var(--tg-cat-ink)]"
            >
              <LayoutGrid size={14} strokeWidth={1.8} aria-hidden />
              {t.allCategories}
            </button>
            {!activeSlug ? (
              <span className="pointer-events-none absolute inset-x-1 bottom-0 h-[2.5px] rounded-full bg-[var(--tg-ink)]" />
            ) : null}
          </div>
          {CATEGORY_MENU.filter((c) => c.id !== 'free').map((item) => {
            const active = activeSlug === item.id || item.href === `/c/${activeSlug}`;
            return (
              <Link
                key={item.id}
                href={withLang(item.href, lang)}
                className={`relative inline-flex h-12 shrink-0 items-center px-2.5 text-[14px] font-medium ${
                  active ? 'text-[var(--tg-ink)]' : 'text-[var(--tg-olive)]/80'
                }`}
              >
                {categoryTitle(item, t)}
                {active ? (
                  <span className="pointer-events-none absolute inset-x-1 bottom-0 h-[2.5px] rounded-full bg-[var(--tg-ink)]" />
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
