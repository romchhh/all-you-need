'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight, Settings, Star, Users } from 'lucide-react';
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
  moderationStatus?: string | null;
  rejectionReason?: string | null;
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
  canUseBusiness?: boolean;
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
  canUseBusiness = false,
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
    },
    {
      key: 'inquiries',
      label: uk ? 'Звернення' : 'Обращения',
      value: businessStats.contactClicks,
    },
    {
      key: 'favorites',
      label: uk ? 'Обране' : 'Избранное',
      value: businessStats.favoritesTotal,
    },
    {
      key: 'reviews',
      label: uk ? 'Відгуки' : 'Отзывы',
      value: reviewsCount,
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
    <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start lg:gap-12">
      <div className="min-w-0">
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

        <div className="mt-5 flex items-start gap-4">
          <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[22px] bg-[var(--tg-header)]">
            {businessProfile.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={businessProfile.logo} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xl font-bold text-[var(--tg-lime)]">
                {businessProfile.businessName.charAt(0)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-[22px] font-bold tracking-tight text-[var(--tg-ink)]">
                  {businessProfile.businessName}
                </h2>
                <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
                  {[planBadge, businessProfile.city].filter(Boolean).join(' · ')}
                </p>
              </div>
              <Link
                href={withLang('/business/edit', lang)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-ink)]"
                aria-label={uk ? 'Налаштування' : 'Настройки'}
              >
                <Settings size={16} />
              </Link>
            </div>
            {showRating ? (
              <p className="mt-2 inline-flex items-center gap-1 text-[13px] text-[var(--tg-ink)]">
                <Star size={13} className="fill-[var(--tg-star)] text-[var(--tg-star)]" />
                {rating.toFixed(1)} · {reviewsCount} {reviewsCountLabel(reviewsCount, uk ? 'uk' : 'ru')}
              </p>
            ) : null}
            <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-[var(--tg-muted)]">
              <Users size={14} />
              {businessStats.followersCount} {uk ? 'підписників' : 'подписчиков'}
            </p>
          </div>
        </div>

        {businessProfile.description ? (
          <p className="mt-4 line-clamp-3 text-[14px] leading-relaxed text-[var(--tg-muted)]">
            {businessProfile.description}
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-2">
          {publicBusinessHref ? (
            <Link href={publicBusinessHref} className="tg-btn-lime h-12 w-full justify-center text-[14px]">
              <span className="text-[var(--tg-ink)]">{uk ? 'Переглянути профіль' : 'Смотреть профиль'}</span>
            </Link>
          ) : null}
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <BusinessVisibilityButton
                published={businessProfile.isPublished !== false}
                moderationStatus={businessProfile.moderationStatus}
                lang={lang}
              />
            </div>
            <Link
              href={`${withLang('/sell', lang)}?profileType=${canUseBusiness ? 'business' : 'personal'}`}
              className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-[var(--tg-border)] text-[13px] font-semibold text-[var(--tg-ink)]"
            >
              {uk ? 'Нове оголошення' : 'Новое объявление'}
            </Link>
          </div>
        </div>

        <div className="mt-8 border-t border-[var(--tg-border)] pt-6">
          <p className="text-[15px] font-bold tracking-tight text-[var(--tg-ink)]">
            {uk ? `Тариф ${planBadge}` : `Тариф ${planBadge}`}
          </p>
          <p
            className={`mt-1 text-[13px] ${
              businessProfile.isPublished === false || proEnded ? 'text-red-600' : 'text-[var(--tg-muted)]'
            }`}
          >
            {businessProfile.moderationStatus === 'pending'
              ? uk
                ? 'На модерації'
                : 'На модерации'
              : businessProfile.moderationStatus === 'rejected'
                ? uk
                  ? 'Відхилено'
                  : 'Отклонён'
              : businessProfile.isPublished === false
              ? uk
                ? 'Профіль приховано'
                : 'Профиль скрыт'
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
            <p className="mt-3 text-[13px] text-[var(--tg-muted)]">
              Highlight {highlightRemaining}/{planCredits.highlight}
              {' · '}
              {uk ? 'ТОП' : 'ТОП'} {topRemaining}/{planCredits.top}
            </p>
          ) : (
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--tg-muted)]">
              {uk
                ? 'Безкоштовний бізнес-профіль. Pro додає кредити реклами.'
                : 'Бесплатный бизнес-профиль. Pro добавляет кредиты рекламы.'}
            </p>
          )}
          <p className="mt-3 text-[13px] text-[var(--tg-ink)]">
            {uk ? 'Знижка на рекламу' : 'Скидка на рекламу'}{' '}
            <span className="font-bold">{promoDiscount}%</span>
          </p>
          <Link
            href={`${withLang('/business/edit', lang)}#tariff`}
            className="mt-4 inline-flex items-center gap-0.5 text-[13px] font-semibold text-[var(--tg-ink)]"
          >
            {isPro ? (uk ? 'Змінити тариф' : 'Сменить тариф') : uk ? 'Керувати тарифом' : 'Управлять тарифом'}
            <ChevronRight size={15} />
          </Link>
          {businessProfile.subscriptionStatus !== 'draft' ? <BusinessDeactivateButton lang={lang} /> : null}
        </div>

        <div className="mt-8 border-t border-[var(--tg-border)] pt-6">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h3 className="text-[15px] font-bold tracking-tight text-[var(--tg-ink)]">
              {uk ? 'За 30 днів' : 'За 30 дней'}
            </h3>
            <Link href={withLang('/profile/analytics', lang)} className="text-[13px] font-medium text-[var(--tg-ink)]">
              {uk ? 'Усі' : 'Все'}
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {kpiItems.map(({ key, label, value }) => (
              <div key={key}>
                <p className="text-[22px] font-bold leading-none tracking-tight text-[var(--tg-ink)]">
                  {value.toLocaleString(uk ? 'uk-UA' : 'ru-RU')}
                </p>
                <p className="mt-1 text-[12px] text-[var(--tg-muted)]">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {uk ? 'Оголошення' : 'Объявления'}
          </h2>
          <span className="text-[13px] text-[var(--tg-muted)]">{businessStats.totalListings}</span>
        </div>
        <div className="mb-5 flex max-w-full min-w-0 gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {listingTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onListingTabChange(tab.id)}
              className={`tg-chip ${listingTab === tab.id ? 'tg-chip-on' : ''}`}
            >
              {tab.label}
              <span className={listingTab === tab.id ? 'text-[var(--tg-ink)]/70' : 'text-[var(--tg-olive)]/70'}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <div id="business-listings">{renderListings()}</div>
      </div>
    </div>
  );
}
