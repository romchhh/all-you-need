'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Globe,
  Heart,
  Menu,
  MapPin,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { CategoriesNav, CategoriesNavMobile } from '@/components/CategoriesNav';
import { useSwitchLang } from '@/components/LocaleProvider';
import { MobileBurgerMenu } from '@/components/MobileBurgerMenu';
import { MobileCategoriesSheet } from '@/components/MobileCategoriesSheet';
import { MobileTelegramBanner } from '@/components/MobileTelegramBanner';
import { ALL_GERMANY_CITY_ID, cityLabel } from '@/lib/cities';
import { CITY_COOKIE } from '@/lib/cities';
import { CityPickerPanel } from '@/components/CityPickerPanel';
import { HeaderNotifications } from '@/components/HeaderNotifications';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';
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
  const searchParams = useSearchParams();
  const switchLang = useSwitchLang();
  const [cityOpen, setCityOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [burgerOpen, setBurgerOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  const cityName = cityLabel(city, lang);
  const homeBase = withLang('/', lang);
  const homeHref =
    city === ALL_GERMANY_CITY_ID
      ? homeBase
      : `${homeBase}?city=${encodeURIComponent(city)}`;

  const searchAction = withLang('/search', lang);
  const currentQuery = searchParams.get('q') || '';
  const preservedSearch = ['category', 'sub', 'sort', 'condition', 'currency', 'priceMin', 'priceMax', 'free']
    .map((key) => [key, searchParams.get(key)] as const)
    .filter((entry): entry is readonly [string, string] => Boolean(entry[1]));
  const favoritesHref = withLang('/favorites', lang);
  const profileHref = signedIn
    ? withLang('/profile', lang)
    : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile', lang))}`;

  function cityHref(nextCity: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('lang');
    if (nextCity === ALL_GERMANY_CITY_ID) params.delete('city');
    else params.set('city', nextCity);
    const qs = params.toString();
    const base = withLang(pathname, lang);
    return qs ? `${base}?${qs}` : base;
  }

  function goCity(next: string) {
    setCityOpen(false);
    document.cookie = `${CITY_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    window.dispatchEvent(new Event('tg-city-changed'));
    router.push(cityHref(next));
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
        setBurgerOpen(false);
        setCategoriesOpen(false);
      }
    }
    function onOpenCategories() {
      setCategoriesOpen(true);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('tg-open-categories', onOpenCategories);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('tg-open-categories', onOpenCategories);
    };
  }, []);

  return (
    <header ref={rootRef} className="sticky top-0 z-50 overflow-visible">
      <MobileTelegramBanner t={t} />

      <div className="relative bg-[var(--tg-header)] text-white">
        {/* Mobile top bar — burger / search / logo / fav / profile */}
        <div className="relative flex h-[60px] items-center justify-between px-2.5 md:hidden">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                setBurgerOpen(true);
                setMobileSearchOpen(false);
              }}
              className="inline-flex h-11 w-11 items-center justify-center text-white"
              aria-label="Menu"
            >
              <Menu size={22} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="inline-flex h-11 w-11 items-center justify-center text-white"
              aria-label={t.searchPlaceholder}
            >
              {mobileSearchOpen ? <X size={21} strokeWidth={1.7} /> : <Search size={21} strokeWidth={1.7} />}
            </button>
            <button
              type="button"
              onClick={() => setCityOpen((v) => !v)}
              className="inline-flex h-11 max-w-[72px] items-center justify-center gap-0.5 px-1 text-white"
              aria-label={cityName}
            >
              <MapPin size={16} className="text-[var(--tg-lime)]" aria-hidden />
              <span className="truncate text-[11px]">{cityName}</span>
            </button>
          </div>

          <Link
            href={homeHref}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-dark.svg"
              alt="TradeGround"
              className="h-8 w-auto max-w-[6.4rem] object-contain"
            />
          </Link>

          <div className="flex items-center">
            <Link
              href={favoritesHref}
              className="inline-flex h-11 w-11 items-center justify-center text-white"
              aria-label={t.favorites}
            >
              <Heart size={22} strokeWidth={1.7} />
            </Link>
            <Link
              href={profileHref}
              className="inline-flex h-11 w-11 items-center justify-center text-white"
              aria-label={t.profile}
            >
              <UserIcon size={22} strokeWidth={1.7} />
            </Link>
          </div>
        </div>

        {mobileSearchOpen ? (
          <div className="border-t border-white/10 px-3 py-2.5 md:hidden">
            <form
              action={searchAction}
              className="flex h-10 items-center gap-2 rounded-full border border-[var(--tg-search-border)] bg-[var(--tg-search)] px-3.5"
            >
              <Search size={15} className="shrink-0 text-[var(--tg-search-muted)]" aria-hidden />
              <input
                name="q"
                autoFocus
                defaultValue={currentQuery}
                placeholder={t.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-[var(--tg-search-muted)]"
              />
              {city !== ALL_GERMANY_CITY_ID ? (
                <input type="hidden" name="city" value={city} />
              ) : null}
              {preservedSearch.map(([key, value]) => (
                <input key={key} type="hidden" name={key} value={value} />
              ))}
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
                defaultValue={currentQuery}
                placeholder={t.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-[var(--tg-search-muted)]"
              />
              {city !== ALL_GERMANY_CITY_ID ? (
                <input type="hidden" name="city" value={city} />
              ) : null}
              {preservedSearch.map(([key, value]) => (
                <input key={key} type="hidden" name={key} value={value} />
              ))}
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
                  <button
                    type="button"
                    className={`block w-full px-3 py-1.5 text-left text-[13px] hover:bg-[var(--tg-surface)] ${
                      lang === 'ru' ? 'font-semibold' : ''
                    }`}
                    onClick={() => {
                      setLangOpen(false);
                      switchLang('ru');
                    }}
                  >
                    RU
                  </button>
                  <button
                    type="button"
                    className={`block w-full px-3 py-1.5 text-left text-[13px] hover:bg-[var(--tg-surface)] ${
                      lang === 'uk' ? 'font-semibold' : ''
                    }`}
                    onClick={() => {
                      setLangOpen(false);
                      switchLang('uk');
                    }}
                  >
                    UA
                  </button>
                </div>
              ) : null}
            </div>

            <HeaderNotifications lang={lang} signedIn={signedIn} />
            <Link
              href={favoritesHref}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--tg-chip-border)] bg-[var(--tg-chip)] text-white hover:bg-white/5"
              aria-label={t.favorites}
            >
              <Heart size={15} />
            </Link>

            <Link
              href={profileHref}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--tg-chip-border)] bg-[var(--tg-chip)] text-white hover:bg-white/5"
              aria-label={t.profile}
              title={email || t.profile}
            >
              <UserIcon size={15} />
            </Link>

            <Link
              href={
                signedIn
                  ? withLang('/sell', lang)
                  : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell', lang))}`
              }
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
          <div className="absolute left-4 right-4 top-[calc(100%+4px)] z-30 rounded-2xl border border-white/10 bg-[var(--tg-search)] p-3 shadow-xl md:left-[var(--tg-gutter)] md:right-auto md:top-[76px] md:w-72">
            <CityPickerPanel city={city} lang={lang} onSelect={goCity} />
          </div>
        ) : null}
      </div>

      <CategoriesNav lang={lang} t={t} />
      <CategoriesNavMobile
        lang={lang}
        t={t}
        categoriesActive={categoriesOpen}
        onOpenCategories={() => setCategoriesOpen(true)}
      />

      <MobileBurgerMenu
        open={burgerOpen}
        onClose={() => setBurgerOpen(false)}
        onOpenSearch={() => setMobileSearchOpen(true)}
        onOpenCategories={() => setCategoriesOpen(true)}
        lang={lang}
        city={city}
        t={t}
        signedIn={signedIn}
        pathname={pathname}
        onSelectCity={goCity}
      />

      <MobileCategoriesSheet
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        lang={lang}
        t={t}
      />
    </header>
  );
}
