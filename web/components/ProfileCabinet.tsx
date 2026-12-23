'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  Eye,
  Heart,
  LogOut,
  Pencil,
  Plus,
  Star,
  Wallet,
} from 'lucide-react';
import { ProfileListingsManager } from '@/components/ProfileListingsManager';
import { ProfileWallet } from '@/components/ProfileWallet';
import { ProfileMenu } from '@/components/ProfileMenu';
import { ProfileChannelListings } from '@/components/ProfileChannelListings';
import { UserAvatar } from '@/components/UserAvatar';
import {
  ProfileModeSwitcherRich,
  type ProfileViewMode,
} from '@/components/ProfileModeSwitcherRich';
import {
  BusinessOwnerCabinet,
  type BusinessListingTab,
  type WebBusinessProfileData,
} from '@/components/BusinessOwnerCabinet';
import { BusinessStatsPanel } from '@/components/BusinessStatsPanel';
import { BusinessOwnerReviews } from '@/components/BusinessOwnerReviews';
import type { WebListingCard } from '@/lib/home';
import type { BusinessProfileStatsPayload } from '@/lib/business-stats';
import { withLang } from '@/lib/locale-path';
import { reviewsCountLabel } from '@/lib/catalog-filters';
import type { WebLocale } from '@/locales/ru';

type ListingStats = {
  total: number;
  active: number;
  pending: number;
  sold: number;
  inactive?: number;
  rejected?: number;
  expired?: number;
  deactivated?: number;
  views: number;
};

type Props = {
  lang: string;
  t: WebLocale;
  userId: number;
  displayName: string;
  avatarUrl: string | null;
  email: string | null;
  phone: string | null;
  username: string | null;
  rating: number;
  reviewsCount: number;
  balance: number;
  packagesBalance: number;
  onPlatform: string | null;
  sinceMonth: string | null;
  memberSinceLabel: string;
  publicSellerHref: string;
  publicBusinessHref: string | null;
  logoutAction: (formData: FormData) => void | Promise<void>;
  paymentSuccess?: boolean;
  promoListingId?: number;
  scrollToChannel?: boolean;
  personalListings: WebListingCard[];
  businessListings: WebListingCard[];
  personalStats: ListingStats;
  businessStatsCounts: ListingStats;
  businessAnalytics: BusinessProfileStatsPayload;
  businessProfile: WebBusinessProfileData | null;
  favoritesCount: number;
  statusFilter: string;
};

function storageKey(userId: number) {
  return `profileViewMode:web:${userId}`;
}

function statusLabel(status: string, lang: string) {
  const map: Record<string, { ru: string; uk: string }> = {
    all: { ru: 'Все', uk: 'Усі' },
    active: { ru: 'Активные', uk: 'Активні' },
    pending_moderation: { ru: 'На модерации', uk: 'На модерації' },
    sold: { ru: 'Проданные', uk: 'Продані' },
    deactivated: { ru: 'Снятые', uk: 'Зняті' },
    rejected: { ru: 'Отклонённые', uk: 'Відхилені' },
    expired: { ru: 'Истекшие', uk: 'Закінчені' },
  };
  return map[status]?.[lang === 'uk' ? 'uk' : 'ru'] || status;
}

function filterByTab(listings: WebListingCard[], tab: BusinessListingTab): WebListingCard[] {
  if (tab === 'active') {
    return listings.filter((l) => l.status === 'active' || l.status === 'approved');
  }
  if (tab === 'moderation') {
    return listings.filter((l) => l.status === 'pending_moderation');
  }
  return listings.filter((l) =>
    ['deactivated', 'hidden', 'expired', 'sold', 'rejected'].includes(l.status || ''),
  );
}

export function ProfileCabinet(props: Props) {
  const {
    lang,
    t,
    userId,
    displayName,
    avatarUrl,
    businessProfile,
    personalListings,
    businessListings,
    personalStats,
    businessStatsCounts,
    businessAnalytics,
  } = props;
  const uk = lang === 'uk';

  const [mode, setMode] = useState<ProfileViewMode>('personal');
  const [listingTab, setListingTab] = useState<BusinessListingTab>('active');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey(userId));
      if (stored === 'business' && businessProfile) setMode('business');
    } catch {
      /* ignore */
    }
    setReady(true);
  }, [userId, businessProfile]);

  function changeMode(next: ProfileViewMode) {
    if (next === 'business' && !businessProfile) {
      window.location.href = withLang('/business/edit', lang);
      return;
    }
    setMode(next);
    if (next === 'business') setListingTab('active');
    try {
      localStorage.setItem(storageKey(userId), next);
    } catch {
      /* ignore */
    }
  }

  const businessStatusLabel = useMemo(() => {
    if (!businessProfile) return uk ? 'Створити' : 'Создать';
    const s = businessProfile.subscriptionStatus || 'draft';
    if (s === 'draft') return uk ? 'Чернетка' : 'Черновик';
    // Deactivated / paused: subscription may stay active, but profile is hidden
    if (businessProfile.isPublished === false) {
      return uk ? 'Неактивний' : 'Неактивен';
    }
    if (s === 'expired') return uk ? 'Неактивний' : 'Неактивен';
    if (s === 'active') return uk ? 'Активний' : 'Активен';
    return s;
  }, [businessProfile, uk]);

  const isBusinessView = ready && mode === 'business' && Boolean(businessProfile);

  const visibleBusinessListings = useMemo(
    () => filterByTab(businessListings, listingTab),
    [businessListings, listingTab],
  );

  const personalFilters = [
    { key: 'all', value: personalStats.total },
    { key: 'active', value: personalStats.active },
    { key: 'pending_moderation', value: personalStats.pending },
    { key: 'sold', value: personalStats.sold },
    { key: 'deactivated', value: personalStats.deactivated ?? null },
    { key: 'rejected', value: personalStats.rejected ?? null },
    { key: 'expired', value: personalStats.expired ?? null },
  ];

  const bizStatsForCabinet: BusinessProfileStatsPayload = {
    ...businessAnalytics,
    activeListings: businessStatsCounts.active,
    totalListings: businessStatsCounts.total,
    // Prefer analytics pending (includes moderationStatus=pending), not narrow listing-stats count.
    pendingListings:
      typeof businessAnalytics.pendingListings === 'number'
        ? businessAnalytics.pendingListings
        : businessStatsCounts.pending,
    inactiveListings: businessStatsCounts.inactive ?? 0,
  };

  return (
    <div className="pb-12 sm:pb-16">
      {!isBusinessView ? (
        <section className="bg-[var(--tg-header)] text-white">
          <div className="tg-container py-7 sm:py-10">
            <div className="mb-5 max-w-xl">
              <ProfileModeSwitcherRich
                mode={mode}
                onChange={changeMode}
                personalName={displayName}
                personalAvatar={avatarUrl}
                businessName={
                  businessProfile?.businessName || (uk ? 'Бізнес' : 'Бизнес')
                }
                businessLogo={businessProfile?.logo}
                businessStatusLabel={businessStatusLabel}
                lang={lang}
              />
            </div>

            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <UserAvatar
                  src={avatarUrl}
                  name={displayName}
                  className="h-[72px] w-[72px] shrink-0 rounded-full bg-white/10 text-white ring-2 ring-[#C8E6A0]/45 sm:h-24 sm:w-24"
                  textClassName="text-2xl sm:text-[26px]"
                />
                <div className="min-w-0 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8E6A0]">
                    {uk ? 'Особистий кабінет' : 'Личный кабинет'}
                  </p>
                  <h1 className="mt-1 truncate text-[28px] font-bold tracking-tight sm:text-[36px]">
                    {displayName}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-white/65">
                    {props.email ? <span className="truncate">{props.email}</span> : null}
                    {props.phone ? <span>{props.phone}</span> : null}
                    {props.username ? <span>@{props.username}</span> : null}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-white/75">
                    <span className="inline-flex items-center gap-1.5">
                      {props.reviewsCount > 0 ? (
                        <>
                          <Star
                            size={14}
                            className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                            aria-hidden
                          />
                          {Number(props.rating || 0).toFixed(1)}
                          <span className="text-white/40">·</span>
                          {props.reviewsCount} {reviewsCountLabel(props.reviewsCount, lang)}
                        </>
                      ) : (
                        <span>{uk ? 'Поки немає відгуків' : 'Пока нет отзывов'}</span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet size={14} className="text-[#C8E6A0]" />
                      €{props.balance.toFixed(2)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Eye size={14} className="text-white/50" />
                      {personalStats.views} {t.views.toLowerCase()}
                    </span>
                    <Link
                      href={withLang('/favorites', lang)}
                      className="inline-flex items-center gap-1.5 text-white/75 hover:text-white"
                    >
                      <Heart size={14} className="text-white/50" />
                      {props.favoritesCount} {t.favorites.toLowerCase()}
                    </Link>
                  </div>
                  {props.onPlatform ? (
                    <p className="mt-2 text-[13px] text-white/70">{props.onPlatform}</p>
                  ) : null}
                  {props.sinceMonth ? (
                    <p className="mt-0.5 text-[12px] text-white/45">
                      {props.memberSinceLabel} {props.sinceMonth}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a href="#wallet" className="tg-btn-lime h-11 px-5 text-[13px]">
                  <Wallet size={15} className="text-[var(--tg-ink)]" />
                  <span className="text-[var(--tg-ink)]">
                    {uk ? 'Поповнити баланс' : 'Пополнить баланс'}
                  </span>
                </a>
                <Link
                  href={`${withLang('/sell', lang)}?profileType=personal`}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border-2 border-white/25 bg-transparent px-4 text-[13px] font-semibold text-white hover:bg-white/10"
                >
                  <Plus size={15} />
                  {t.createListing}
                </Link>
                <Link
                  href={withLang('/profile/edit', lang)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-[var(--tg-ink)]"
                >
                  <Pencil size={14} className="text-[var(--tg-ink)]" />
                  <span className="text-[var(--tg-ink)]">
                    {uk ? 'Редагувати' : 'Редактировать'}
                  </span>
                </Link>
                <Link
                  href={props.publicSellerHref}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 text-[13px] font-semibold text-white hover:bg-white/10"
                >
                  <ExternalLink size={14} />
                  {uk ? 'Як бачать інші' : 'Как видят другие'}
                </Link>
                <form action={props.logoutAction}>
                  <button
                    type="submit"
                    className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-[13px] font-medium text-white/70 hover:text-white"
                  >
                    <LogOut size={14} />
                    {t.logout}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <div className="tg-container mt-5 sm:mt-6">
        {props.paymentSuccess ? (
          <p className="mb-4 rounded-2xl border border-[#C8E6A0]/35 bg-[#E8F0E0] px-4 py-3 text-[13px] text-[#2D3E28]">
            {uk
              ? 'Оплату прийнято. Баланс або пакет оновляться за кілька секунд.'
              : 'Оплата принята. Баланс или пакет обновятся через несколько секунд.'}
          </p>
        ) : null}

        {isBusinessView && businessProfile ? (
          <BusinessOwnerCabinet
            lang={lang}
            personalName={displayName}
            personalAvatar={avatarUrl}
            businessProfile={businessProfile}
            businessStats={bizStatsForCabinet}
            rating={props.rating}
            reviewsCount={props.reviewsCount}
            profileViewMode={mode}
            onProfileModeChange={changeMode}
            businessStatusLabel={businessStatusLabel}
            listingTab={listingTab}
            onListingTabChange={setListingTab}
            publicBusinessHref={props.publicBusinessHref}
            renderListings={() =>
              visibleBusinessListings.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-6 py-12 text-center">
                  <p className="text-[15px] font-semibold text-[var(--tg-ink)]">
                    {uk ? 'Немає оголошень у цій вкладці' : 'Нет объявлений в этой вкладке'}
                  </p>
                  <Link
                    href={`${withLang('/sell', lang)}?profileType=business`}
                    className="tg-btn-lime mt-4 inline-flex h-11 px-5 text-[14px]"
                  >
                    <Plus size={16} className="text-[var(--tg-ink)]" />
                    <span className="text-[var(--tg-ink)]">{t.createListing}</span>
                  </Link>
                </div>
              ) : (
                <ProfileListingsManager
                  listings={visibleBusinessListings}
                  lang={lang}
                  editLabel={t.editListing}
                  highlightPromoId={props.promoListingId}
                />
              )
            }
          />
        ) : null}

        {isBusinessView && businessProfile ? (
          <div id="wallet" className="mt-5">
            <ProfileWallet
              lang={lang}
              balance={props.balance}
              packagesBalance={props.packagesBalance}
            />
          </div>
        ) : null}

        {!isBusinessView ? (
          <>
            <div id="wallet">
              <ProfileWallet
                lang={lang}
                balance={props.balance}
                packagesBalance={props.packagesBalance}
              />
            </div>

            <ProfileMenu
              lang={lang}
              favoritesCount={props.favoritesCount}
              hasBusiness={Boolean(businessProfile)}
            />

            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
                  {t.myListings}
                </h2>
                <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
                  {uk
                    ? 'Особисті оголошення (не бізнес)'
                    : 'Личные объявления (не бизнес)'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {personalFilters.map((item) => (
                  <Link
                    key={item.key}
                    href={`${withLang('/profile', lang)}?status=${item.key}`}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold transition-colors ${
                      props.statusFilter === item.key
                        ? 'bg-[var(--tg-header)] text-white'
                        : 'border border-[var(--tg-border)] bg-white text-[var(--tg-muted)] hover:text-[var(--tg-ink)]'
                    }`}
                  >
                    {statusLabel(item.key, lang)}
                    {item.value != null ? (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                          props.statusFilter === item.key
                            ? 'bg-white/15'
                            : 'bg-[var(--tg-surface)]'
                        }`}
                      >
                        {item.value}
                      </span>
                    ) : null}
                  </Link>
                ))}
              </div>
            </div>

            {personalListings.length === 0 ? (
              <div className="mt-6 rounded-[24px] border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-6 py-14 text-center">
                <p className="text-[16px] font-semibold text-[var(--tg-ink)]">
                  {props.statusFilter === 'all'
                    ? t.noListings
                    : uk
                      ? 'Немає оголошень з цим статусом'
                      : 'Нет объявлений с этим статусом'}
                </p>
                <Link
                  href={`${withLang('/sell', lang)}?profileType=personal`}
                  className="tg-btn-lime mt-5 inline-flex h-11 px-5 text-[14px]"
                >
                  <Plus size={16} className="text-[var(--tg-ink)]" />
                  <span className="text-[var(--tg-ink)]">{t.createListing}</span>
                </Link>
              </div>
            ) : (
              <div className="mt-6">
                <ProfileListingsManager
                  listings={personalListings}
                  lang={lang}
                  editLabel={t.editListing}
                  highlightPromoId={props.promoListingId}
                />
              </div>
            )}

            <div className="mt-10">
              <BusinessOwnerReviews lang={lang} />
            </div>

            <div id="channel-listings">
              <ProfileChannelListings lang={lang} />
            </div>
            {props.scrollToChannel ? (
              <script
                dangerouslySetInnerHTML={{
                  __html: `document.getElementById('channel-listings')?.scrollIntoView({behavior:'smooth',block:'start'})`,
                }}
              />
            ) : null}
          </>
        ) : null}

        {isBusinessView ? (
          <>
            <BusinessStatsPanel lang={lang} />
            <BusinessOwnerReviews lang={lang} />
          </>
        ) : null}
      </div>
    </div>
  );
}
