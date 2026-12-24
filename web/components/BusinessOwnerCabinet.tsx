'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  Rocket,
  Settings,
  Star,
  Users,
} from 'lucide-react';
import {
  ProfileModeSwitcherRich,
  type ProfileViewMode,
} from '@/components/ProfileModeSwitcherRich';
import { withLang } from '@/lib/locale-path';
import { reviewsCountLabel } from '@/lib/catalog-filters';
import { BUSINESS_PLAN_MONTHLY_CREDITS } from '@/lib/payments/businessConstants';
import type { BusinessProfileStatsPayload } from '@/lib/business-stats';
import { BusinessVisibilityButton } from '@/components/BusinessVisibilityButton';
import { BusinessDeactivateButton } from '@/components/BusinessDeactivateButton';

export type BusinessListingTab = 'active' | 'moderation' | 'inactive';

export type WebBusinessProfileData = {
  id: number;
  businessName: string;
  logo?: string | null;
  description?: string | null;
  city?: string | null;
  plan?: string | null;
  subscriptionStatus?: string | null;
  subscriptionEndsAt?: string | null;
  subscriptionAutoRenew?: boolean | null;
  highlightCreditsRemaining?: number | null;
  topCreditsRemaining?: number | null;
  followersCount?: number | null;
  isPublished?: boolean | null;
};

type Props = {
  lang: string;
  personalName: string;
  personalAvatar?: string | null;
  businessProfile: WebBusinessProfileData;
  businessStats: BusinessProfileStatsPayload;
  rating: number;
  reviewsCount: number;
  profileViewMode: ProfileViewMode;
  onProfileModeChange: (mode: ProfileViewMode) => void;
  businessStatusLabel?: string | null;
  listingTab: BusinessListingTab;
  onListingTabChange: (tab: BusinessListingTab) => void;
  publicBusinessHref: string | null;
  renderListings: () => ReactNode;
};

function formatDate(iso: string, lang: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function BusinessOwnerCabinet({
  lang,
  personalName,
  personalAvatar,
  businessProfile,
  businessStats,
  rating,
  reviewsCount,
  profileViewMode,
  onProfileModeChange,
  businessStatusLabel,
  listingTab,
  onListingTabChange,
  publicBusinessHref,
  renderListings,
}: Props) {
  const uk = lang === 'uk';
  const isPro = (businessProfile.plan || '').toLowerCase() === 'business_pro';
  const planCredits = BUSINESS_PLAN_MONTHLY_CREDITS[isPro ? 'business_pro' : 'business'];
  const highlightRemaining = businessProfile.highlightCreditsRemaining ?? 0;
  const topRemaining = businessProfile.topCreditsRemaining ?? 0;
  const promoDiscount = isPro ? 20 : 10;
  const showRating = reviewsCount > 0 && rating > 0;
  const renewalDate = businessProfile.subscriptionEndsAt
    ? formatDate(businessProfile.subscriptionEndsAt, lang)
    : null;
  const endsMs = businessProfile.subscriptionEndsAt
    ? new Date(businessProfile.subscriptionEndsAt).getTime()
    : NaN;
  const proEnded = Number.isFinite(endsMs) && endsMs <= Date.now();
  const planBadge = isPro ? 'Business Pro' : 'Business';

  const kpiItems = [
    {
      key: 'views',
      label: uk ? 'Перегляди' : 'Просмотры',
      value: businessStats.profileViews + businessStats.listingViews,
      icon: Eye,
    },
    {
      key: 'inquiries',
      label: uk ? 'Звернення' : 'Обращения',
      value: businessStats.contactClicks,
      icon: MessageCircle,
    },
    {
      key: 'favorites',
      label: uk ? 'Обране' : 'Избранное',
      value: businessStats.favoritesTotal,
      icon: Heart,
    },
    {
      key: 'reviews',
      label: uk ? 'Відгуки' : 'Отзывы',
      value: reviewsCount,
      icon: Star,
    },
  ] as const;

  const listingTabs: Array<{ id: BusinessListingTab; label: string; count: number }> = [
    {
      id: 'active',
      label: uk ? 'Активні' : 'Активные',
      count: businessStats.activeListings,
    },
    {
      id: 'moderation',
      label: uk ? 'Модерація' : 'Модерация',
      count: businessStats.pendingListings,
    },
    {
      id: 'inactive',
      label: uk ? 'Неактивні' : 'Неактивные',
      count: businessStats.inactiveListings,
    },
  ];

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-4">
      <ProfileModeSwitcherRich
        mode={profileViewMode}
        onChange={onProfileModeChange}
        personalName={personalName}
        personalAvatar={personalAvatar}
        businessName={businessProfile.businessName}
        businessLogo={businessProfile.logo}
        businessStatusLabel={businessStatusLabel}
        lang={lang}
      />

      {/* Identity */}
      <div className="tg-section-card">
        <div className="mb-4 flex items-start gap-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[var(--tg-header)] shadow-[0_10px_24px_rgba(30,32,29,0.16)] sm:h-24 sm:w-24">
            {businessProfile.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={businessProfile.logo} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#3F5331]/30 text-3xl font-bold text-[var(--tg-lime)]">
                {businessProfile.businessName.charAt(0)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 pt-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-bold text-[var(--tg-ink)]">
                {businessProfile.businessName}
              </h2>
              <span className="shrink-0 rounded px-2 py-0.5 text-[10px] font-bold tracking-wide bg-[var(--tg-lime)] text-[var(--tg-ink)]">
                {planBadge}
              </span>
            </div>
            {businessProfile.city ? (
              <p className="mb-1 text-sm text-[var(--tg-muted)]">{businessProfile.city}</p>
            ) : null}
            {showRating ? (
              <div className="mb-1 flex items-center gap-1 text-sm text-[var(--tg-muted)]">
                <Star size={14} className="fill-amber-400 text-amber-400" />
                <span>
                  {rating.toFixed(1)} · {reviewsCount} {reviewsCountLabel(reviewsCount, uk ? 'uk' : 'ru')}
                </span>
              </div>
            ) : null}
            <div className="flex flex-col gap-0.5 text-sm text-[var(--tg-muted)]">
              <div className="flex items-center gap-1">
                <Users size={14} className="shrink-0" />
                <span>
                  {businessStats.followersCount} {uk ? 'підписників' : 'подписчиков'}
                </span>
              </div>
              <p className="pl-5 text-[11px] leading-snug opacity-90">
                {uk
                  ? 'Отримують сповіщення в Telegram про нові оголошення'
                  : 'Получают уведомления в Telegram о новых объявлениях'}
              </p>
            </div>
          </div>
        </div>

        {businessProfile.description ? (
          <p className="mb-4 line-clamp-4 text-sm leading-relaxed text-[var(--tg-muted)]">
            {businessProfile.description}
          </p>
        ) : null}

        <div className="flex gap-2">
          {publicBusinessHref ? (
            <Link
              href={publicBusinessHref}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--tg-border)] px-4 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)]"
            >
              <Eye size={16} />
              {uk ? 'Переглянути профіль' : 'Смотреть профиль'}
            </Link>
          ) : null}
          <BusinessVisibilityButton
            published={businessProfile.isPublished !== false}
            lang={lang}
          />
          <Link
            href={withLang('/business/edit', lang)}
            aria-label={uk ? 'Налаштування' : 'Настройки'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--tg-border)] text-[var(--tg-ink)]"
          >
            <Settings size={18} />
          </Link>
        </div>
      </div>

      {/* Tariff */}
      <div className="tg-section-card">
        <p className="text-sm font-semibold tracking-tight text-[var(--tg-ink)]">
          {uk ? `Ваш тариф: ${planBadge}` : `Ваш тариф: ${planBadge}`}
        </p>
        <p
          className={`mt-1 text-xs font-medium ${
            businessProfile.isPublished === false || proEnded
              ? 'text-red-600'
              : 'text-[var(--tg-olive)]'
          }`}
        >
          {businessProfile.isPublished === false
            ? uk
              ? 'Неактивний · профіль приховано'
              : 'Неактивен · профиль скрыт'
            : proEnded && renewalDate
              ? uk
                ? `Pro закінчився ${renewalDate}`
                : `Pro закончился ${renewalDate}`
              : isPro && renewalDate
                ? uk
                  ? `Активний до ${renewalDate}`
                  : `Активен до ${renewalDate}`
                : uk
                  ? 'Активний'
                  : 'Активен'}
        </p>

        {isPro ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-[var(--tg-muted)]">
                {uk ? 'Highlight залишилось' : 'Highlight осталось'}
              </p>
              <p className="text-sm font-bold tabular-nums text-[var(--tg-ink)]">
                {highlightRemaining} / {planCredits.highlight}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--tg-muted)]">
                {uk ? 'ТОП залишилось' : 'ТОП осталось'}
              </p>
              <p className="text-sm font-bold tabular-nums text-[var(--tg-ink)]">
                {topRemaining} / {planCredits.top}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-[var(--tg-muted)]">
            {uk
              ? 'Безкоштовний бізнес-профіль. Оновіть до Pro для кредитів реклами.'
              : 'Бесплатный бизнес-профиль. Обновите до Pro для кредитов рекламы.'}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[var(--tg-lime)]/25 px-3 py-2.5 text-sm">
          <span className="text-[var(--tg-ink)]">
            {uk ? 'Знижка на рекламу' : 'Скидка на рекламу'}
          </span>
          <span className="font-bold tabular-nums text-[var(--tg-olive)]">{promoDiscount}%</span>
        </div>

        <Link
          href={`${withLang('/business/edit', lang)}#tariff`}
          className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-full border border-[var(--tg-border)] px-4 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)]"
        >
          {isPro
            ? uk
              ? 'Змінити тариф'
              : 'Сменить тариф'
            : uk
              ? 'Керувати тарифом'
              : 'Управлять тарифом'}
          <ChevronRight size={16} />
        </Link>
        {businessProfile.subscriptionStatus !== 'draft' ? (
          <BusinessDeactivateButton lang={lang} />
        ) : null}
      </div>

      {/* 30-day KPIs */}
      <div className="overflow-hidden rounded-[24px] border border-[var(--tg-border)] bg-white shadow-[0_1px_0_rgba(30,32,29,0.03)]">
        <div className="flex items-center justify-between border-b border-[var(--tg-border)] px-4 py-3">
          <h3 className="text-sm font-semibold text-[var(--tg-ink)]">
            {uk ? 'Результати за 30 днів' : 'Результаты за 30 дней'}
          </h3>
          <Link
            href={withLang('/business/edit', lang)}
            className="text-xs font-semibold text-[var(--tg-olive)]"
          >
            {uk ? 'Усі ›' : 'Все ›'}
          </Link>
        </div>
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--tg-border)] sm:grid-cols-4 sm:divide-y-0 lg:grid-cols-2 lg:divide-y">
          {kpiItems.map(({ key, label, value, icon: Icon }) => (
            <div key={key} className="px-1 py-4 text-center">
              <Icon size={16} className="mx-auto mb-2 text-[var(--tg-olive)]" />
              <div className="text-lg font-bold tabular-nums leading-none text-[var(--tg-ink)]">
                {value.toLocaleString(uk ? 'uk-UA' : 'ru-RU')}
              </div>
              <div className="mt-2 text-[10px] leading-tight text-[var(--tg-muted)]">{label}</div>
            </div>
          ))}
        </div>
      </div>

      </div>

      <div className="space-y-4">
      {/* Listings header + tabs */}
      <div className="overflow-hidden rounded-[22px] border border-[var(--tg-border)] bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--tg-border)] px-4 py-3">
          <h3 className="text-sm font-semibold text-[var(--tg-ink)]">
            {uk ? 'Оголошення бізнесу' : 'Объявления бизнеса'}
          </h3>
          <Link
            href={`${withLang('/sell', lang)}?profileType=business`}
            className="rounded-full border border-[var(--tg-border)] px-3 py-1.5 text-[11px] font-semibold text-[var(--tg-ink)]"
          >
            + {uk ? 'Додати' : 'Добавить'}
          </Link>
        </div>

        <div className="flex gap-1 border-b border-[var(--tg-border)] p-2">
          {listingTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onListingTabChange(tab.id)}
              className={`flex-1 rounded-xl px-2 py-2 text-xs font-semibold transition-colors ${
                listingTab === tab.id
                  ? 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
                  : 'text-[var(--tg-muted)] hover:bg-[var(--tg-surface)]'
              }`}
            >
              {tab.label} {tab.count}
            </button>
          ))}
        </div>

        <div className="p-3">
          <Link
            href={withLang('/profile', lang)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--tg-header)] px-4 py-3 text-[13px] font-semibold text-white"
            onClick={(e) => {
              // stay on page — promo is per-listing below
              e.preventDefault();
              const el = document.getElementById('business-listings');
              el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            <Rocket size={16} />
            {uk ? 'Рекламувати оголошення' : 'Рекламировать объявления'}
          </Link>
        </div>
      </div>

      <div id="business-listings">{renderListings()}</div>
      </div>
    </div>
  );
}
