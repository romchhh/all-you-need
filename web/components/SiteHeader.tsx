'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Globe,
  Heart,
  LayoutGrid,
  MapPin,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ALL_GERMANY_CITY_ID, HEADER_CITY_OPTIONS, cityLabel } from '@/lib/cities';
import { CATEGORY_NAV, type Lang } from '@/lib/i18n';
import { switchLangPath, withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';

export function SiteHeader({
  lang,
  city,
  t,
  signedIn,
  email,
}: {
  lang: Lang;
  city: string;
  t: WebLocale;
  signedIn: boolean;
  email?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [cityOpen, setCityOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement>(null);

  const cityName = cityLabel(city, lang);
  const homeBase = withLang('/', lang);
  const homeHref =
    city === ALL_GERMANY_CITY_ID
      ? homeBase
      : `${homeBase}?city=${encodeURIComponent(city)}`;

  const searchAction = withLang('/search', lang);

  function cityHref(nextCity: string) {
    const params = new URLSearchParams(
      typeof window !== 'undefined' ? window.location.search : '',
    );
    params.delete('lang');
    if (nextCity === ALL_GERMANY_CITY_ID) params.delete('city');
    else params.set('city', nextCity);
    const qs = params.toString();
    const base = withLang(pathname, lang);
    return qs ? `${base}?${qs}` : base;
  }

  function goCity(next: string) {
    setCityOpen(false);
    router.push(cityHref(next));
  }

  function langHref(next: Lang) {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    return switchLangPath(pathname, search, next);
  }

  useEffect(() => {
    function onPointer(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setCityOpen(false);
        setLangOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setCityOpen(false);
        setLangOpen(false);
        setMobileSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <header ref={rootRef} className="sticky top-0 z-50">
      <div className="relative bg-[var(--tg-header)] text-white">
        {/* Mobile top bar — logo left, actions right (no overlap) */}
        <div className="tg-container flex h-14 items-center justify-between gap-2 md:hidden">
          <Link href={homeHref} className="min-w-0 shrink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-dark.svg"
              alt="TradeGround"
              className="h-7 w-auto max-w-[7.5rem] object-contain object-left"
            />
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--tg-chip-border)] bg-[var(--tg-chip)]"
              aria-label={t.searchPlaceholder}
            >
              {mobileSearchOpen ? <X size={15} /> : <Search size={15} />}
            </button>
            <button
              type="button"
              onClick={() => {
                setCityOpen((v) => !v);
                setLangOpen(false);
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--tg-chip-border)] bg-[var(--tg-search)]"
              aria-label={cityName}
              title={cityName}
            >
              <MapPin size={15} className="text-[var(--tg-lime)]" aria-hidden />
            </button>
            <Link
              href={signedIn ? withLang('/sell', lang) : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell', lang))}`}
              className="tg-btn-lime h-9 w-9 shrink-0 justify-center px-0 text-[16px]"
              aria-label={t.createListing}
            >
              <span className="text-[var(--tg-ink)]">+</span>
            </Link>
          </div>
        </div>

        {mobileSearchOpen ? (
          <div className="border-t border-white/10 px-[var(--tg-gutter)] py-2.5 md:hidden">
            <form
              action={searchAction}
              className="flex h-10 items-center gap-2 rounded-full border border-[var(--tg-search-border)] bg-[var(--tg-search)] px-3.5"
            >
              <Search size={15} className="shrink-0 text-[var(--tg-search-muted)]" aria-hidden />
              <input
                name="q"
                autoFocus
                placeholder={t.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-[var(--tg-search-muted)]"
              />
              {city !== ALL_GERMANY_CITY_ID ? (
                <input type="hidden" name="city" value={city} />
              ) : null}
            </form>
          </div>
        ) : null}

        {/* Desktop bar */}
        <div className="tg-container relative hidden h-[72px] items-center justify-between gap-2.5 md:flex">
          <div className="flex min-w-0 max-w-[40%] items-center gap-2">
            <form
              action={searchAction}
              className="flex h-10 min-w-0 max-w-[250px] flex-1 items-center gap-2 rounded-full border border-[var(--tg-search-border)] bg-[var(--tg-search)] px-3.5"
            >
              <Search size={15} className="shrink-0 text-[var(--tg-search-muted)]" aria-hidden />
              <input
                name="q"
                placeholder={t.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-[var(--tg-search-muted)]"
              />
              {city !== ALL_GERMANY_CITY_ID ? (
                <input type="hidden" name="city" value={city} />
              ) : null}
            </form>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setCityOpen((v) => !v);
                  setLangOpen(false);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--tg-search)] px-3 text-[13px] text-white"
              >
                <MapPin size={13} className="text-[var(--tg-lime)]" aria-hidden />
                <span>{cityName}</span>
                <ChevronDown size={13} className="text-white/70" aria-hidden />
              </button>
            </div>
          </div>

          <Link
            href={homeHref}
            className="pointer-events-auto absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-dark.svg" alt="TradeGround" className="h-10 w-auto" />
          </Link>

          <div className="flex shrink-0 items-center justify-end gap-1.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setLangOpen((v) => !v);
                  setCityOpen(false);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--tg-chip-border)] bg-[var(--tg-chip)] px-3 text-[13px] font-medium text-white"
              >
                <Globe size={15} aria-hidden />
                <span>{lang.toUpperCase()}</span>
                <ChevronDown size={13} className="text-white/70" aria-hidden />
              </button>
              {langOpen ? (
                <div className="absolute right-0 top-[calc(100%+6px)] z-20 w-28 overflow-hidden rounded-xl border border-[var(--tg-border)] bg-white py-1 text-[var(--tg-ink)] shadow-xl">
                  <Link
                    href={langHref('ru')}
                    className="block px-3 py-1.5 text-[13px] hover:bg-[var(--tg-surface)]"
                    onClick={() => setLangOpen(false)}
                  >
                    RU
                  </Link>
                  <Link
                    href={langHref('uk')}
                    className="block px-3 py-1.5 text-[13px] hover:bg-[var(--tg-surface)]"
                    onClick={() => setLangOpen(false)}
                  >
                    UK
                  </Link>
                </div>
              ) : null}
            </div>

            <Link
              href={signedIn ? withLang('/favorites', lang) : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/favorites', lang))}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--tg-chip-border)] bg-[var(--tg-chip)] text-white hover:bg-white/5"
              aria-label={t.favorites}
            >
              <Heart size={15} />
            </Link>

            <Link
              href={signedIn ? withLang('/profile', lang) : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile', lang))}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--tg-chip-border)] bg-[var(--tg-chip)] text-white hover:bg-white/5"
              aria-label={t.profile}
              title={email || t.profile}
            >
              <UserIcon size={15} />
            </Link>

            <Link
              href={signedIn ? withLang('/sell', lang) : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell', lang))}`}
              className="tg-btn-lime ml-0.5 h-10 px-3.5 text-[13px]"
            >
              <span className="text-[var(--tg-ink)]">{t.postAd}</span>
              <span className="text-[var(--tg-ink)]" aria-hidden>
                +
              </span>
            </Link>
          </div>
        </div>

        {cityOpen ? (
          <div className="absolute left-4 right-4 top-[calc(100%+4px)] z-30 max-h-72 overflow-auto rounded-xl border border-white/10 bg-[var(--tg-search)] py-1 shadow-xl md:left-[var(--tg-gutter)] md:right-auto md:top-[76px] md:w-52">
            {HEADER_CITY_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => goCity(option.id)}
                className={`block w-full px-3 py-2 text-left text-[13px] hover:bg-white/5 ${
                  option.id === city ? 'text-[var(--tg-lime)]' : 'text-white'
                }`}
              >
                {option[lang]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <nav className="border-b border-[var(--tg-border)] bg-white">
        <div className="tg-container relative">
          <div
            ref={navRef}
            className="-mx-[var(--tg-gutter)] flex items-center gap-1 overflow-x-auto px-[var(--tg-gutter)] py-2 scrollbar-hide"
          >
            <Link
              href={withLang('/categories', lang)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--tg-surface)] px-3 py-1.5 text-[13px] font-medium text-[var(--tg-olive)]"
            >
              <LayoutGrid size={13} aria-hidden />
              {t.allCategories}
            </Link>
            {CATEGORY_NAV.map((item) => (
              <Link
                key={item.id}
                href={withLang(item.href, lang)}
                className="shrink-0 rounded-full px-3 py-1.5 text-[13px] text-[var(--tg-olive)] hover:bg-[var(--tg-surface)]"
              >
                {t.categories[item.id]}
              </Link>
            ))}
          </div>
          <button
            type="button"
            aria-label="scroll"
            onClick={() => navRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
            className="absolute right-2 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[var(--tg-olive)] shadow-sm ring-1 ring-[var(--tg-border)] lg:inline-flex"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </nav>
    </header>
  );
}
