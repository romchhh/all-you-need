'use client';

import Link from 'next/link';
import {
  ChevronDown,
  ChevronRight,
  Globe,
  Heart,
  LayoutGrid,
  List,
  MapPin,
  Search,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useSwitchLang } from '@/components/LocaleProvider';
import { HEADER_CITY_OPTIONS, cityLabel } from '@/lib/cities';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';

export function MobileBurgerMenu({
  open,
  onClose,
  onOpenSearch,
  onOpenCategories,
  lang,
  city,
  t,
  signedIn,
  pathname,
  onSelectCity,
}: {
  open: boolean;
  onClose: () => void;
  onOpenSearch: () => void;
  onOpenCategories: () => void;
  lang: Lang;
  city: string;
  t: WebLocale;
  signedIn: boolean;
  pathname: string;
  onSelectCity: (cityId: string) => void;
}) {
  const switchLang = useSwitchLang();
  const cityName = cityLabel(city, lang);
  const homeHref = withLang('/', lang);
  const sellHref = signedIn
    ? withLang('/sell', lang)
    : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell', lang))}`;
  const loginHref = `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang(pathname || '/', lang))}`;

  useBodyScrollLock(open);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[var(--tg-header)] text-white md:hidden">
      <div className="flex h-14 items-center justify-between px-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full"
            aria-label="Close"
          >
            <X size={22} />
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSearch();
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full"
            aria-label={t.searchPlaceholder}
          >
            <Search size={20} />
          </button>
        </div>
        <Link href={homeHref} onClick={onClose} className="absolute left-1/2 -translate-x-1/2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-dark.svg" alt="TradeGround" className="h-7 w-auto" />
        </Link>
        <div className="flex items-center gap-1">
          <Link
            href={
              signedIn
                ? withLang('/favorites', lang)
                : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/favorites', lang))}`
            }
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full"
            aria-label={t.favorites}
          >
            <Heart size={20} />
          </Link>
          <Link
            href={
              signedIn
                ? withLang('/profile', lang)
                : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile', lang))}`
            }
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full"
            aria-label={t.profile}
          >
            <UserIcon size={20} />
          </Link>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-2">
        <Link
          href={sellHref}
          onClick={onClose}
          className="tg-btn-lime flex h-12 w-full items-center justify-center text-[15px] font-semibold"
        >
          <span className="text-[var(--tg-ink)]">{t.createListing}</span>
        </Link>
        {!signedIn ? (
          <Link
            href={loginHref}
            onClick={onClose}
            className="mt-3 flex h-12 w-full items-center justify-center rounded-full border border-white/35 text-[15px] font-semibold text-white"
          >
            {t.loginRegister}
          </Link>
        ) : null}

        <div className="relative mt-4">
          <label className="flex w-full items-center gap-3 rounded-2xl bg-white/10 px-4 py-3">
            <MapPin size={18} className="shrink-0 text-[var(--tg-lime)]" aria-hidden />
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-[11px] text-white/55">{t.locationLabel}</span>
              <span className="block truncate text-[15px] font-semibold">{cityName}</span>
            </span>
            <ChevronDown size={18} className="shrink-0 text-white/50" aria-hidden />
            <select
              className="absolute inset-0 cursor-pointer opacity-0"
              value={city}
              onChange={(e) => onSelectCity(e.target.value)}
              aria-label={t.locationLabel}
            >
              {HEADER_CITY_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option[lang]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <nav className="mt-6">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCategories();
            }}
            className="flex w-full items-center gap-3 border-b border-white/10 py-4 text-left text-[16px] font-medium"
          >
            <List size={20} className="text-white/80" aria-hidden />
            <span className="flex-1">{t.allCategories}</span>
            <ChevronRight size={18} className="text-white/40" aria-hidden />
          </button>
          <Link
            href={withLang('/search', lang)}
            onClick={onClose}
            className="flex items-center gap-3 border-b border-white/10 py-4 text-[16px] font-medium"
          >
            <LayoutGrid size={20} className="text-white/80" aria-hidden />
            <span className="flex-1">{t.allListings}</span>
            <ChevronRight size={18} className="text-white/40" aria-hidden />
          </Link>
          <Link
            href={withLang('/businesses', lang)}
            onClick={onClose}
            className="flex items-center gap-3 border-b border-white/10 py-4 text-[16px] font-medium"
          >
            <Store size={20} className="text-white/80" aria-hidden />
            <span className="flex-1">{t.businesses}</span>
            <ChevronRight size={18} className="text-white/40" aria-hidden />
          </Link>
        </nav>

        <nav className="mt-6 space-y-3.5 text-[15px] text-white/85">
          <Link href={homeHref} onClick={onClose} className="block">
            {t.footerNav.site}
          </Link>
          <Link href={withLang('/about', lang)} onClick={onClose} className="block">
            {t.footerNav.about}
          </Link>
          <Link href={withLang('/business/edit', lang)} onClick={onClose} className="block">
            {t.footerNav.business}
          </Link>
          <Link href={withLang('/contacts', lang)} onClick={onClose} className="block">
            {t.footerNav.contacts}
          </Link>
          <Link href={withLang('/help', lang)} onClick={onClose} className="block">
            {t.footerNav.help}
          </Link>
        </nav>

        <div className="mt-10 flex flex-wrap gap-2">
          {(
            [
              { id: 'ru' as const, label: 'RU' },
              { id: 'uk' as const, label: 'UA' },
            ] as const
          ).map((item) => {
            const active = lang === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  switchLang(item.id);
                }}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold ${
                  active
                    ? 'bg-white text-[var(--tg-ink)]'
                    : 'border border-white/35 text-white'
                }`}
              >
                {active ? <Globe size={14} aria-hidden /> : null}
                {item.label}
              </button>
            );
          })}
          {(['EN', 'DE'] as const).map((label) => (
            <span
              key={label}
              className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-[13px] font-semibold text-white/35"
              aria-disabled
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
