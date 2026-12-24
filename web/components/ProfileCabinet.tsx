'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  Wallet,
} from 'lucide-react';
import { ProfileListingsManager } from '@/components/ProfileListingsManager';
import { ProfileWallet } from '@/components/ProfileWallet';
import { ProfileMenu } from '@/components/ProfileMenu';
import { ProfileStatusFilter } from '@/components/ProfileStatusFilter';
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
    all: { ru: 'Все статусы', uk: 'Всі статуси' },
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
  const [walletOpen, setWalletOpen] = useState(Boolean(props.paymentSuccess));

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
      <div
        className={`mx-auto w-full pt-4 ${
          isBusinessView ? 'max-w-[1120px] px-4' : 'max-w-[560px] px-4 lg:max-w-[1120px]'
        }`}
      >
        {props.paymentSuccess ? (
          <p className="mb-4 rounded-2xl border border-[#C8E6A0]/35 bg-[#E8F0E0] px-4 py-3 text-[13px] text-[#2D3E28]">
            {uk
              ? 'Оплату прийнято. Баланс або пакет оновляться за кілька секунд.'
              : 'Оплата принята. Баланс или пакет обновятся через несколько секунд.'}
          </p>
        ) : null}

        {isBusinessView && businessProfile ? (
          <>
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
            <div id="wallet" className="mt-5">
              <ProfileWallet
                lang={lang}
                balance={props.balance}
                packagesBalance={props.packagesBalance}
              />
            </div>
            <BusinessStatsPanel lang={lang} />
            <BusinessOwnerReviews lang={lang} />
            <ProfileMenu
              lang={lang}
              favoritesCount={props.favoritesCount}
              hasBusiness
              publicSellerHref={props.publicBusinessHref || props.publicSellerHref}
            />
            <form action={props.logoutAction} className="mt-3">
              <button
                type="submit"
                className="flex w-full items-center justify-between rounded-xl border border-[var(--tg-border)] px-4 py-3 text-sm font-medium text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
              >
                <span className="inline-flex items-center gap-2">
                  <LogOut size={18} />
                  {t.logout}
                </span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-col lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-8">
            <div className="order-1 lg:order-none lg:col-start-1">
              <div className="mb-3">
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

              <div className="flex items-start gap-4 pb-4 pt-1">
                <UserAvatar
                  src={avatarUrl}
                  name={displayName}
                  className="h-16 w-16 shrink-0 rounded-full border-2 border-[var(--tg-border)] bg-[var(--tg-surface)] text-[var(--tg-ink)] lg:h-[72px] lg:w-[72px]"
                  textClassName="text-xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h1 className="truncate text-lg font-bold text-[var(--tg-ink)] lg:text-xl">{displayName}</h1>
                      {props.username ? (
                        <p className="truncate text-sm text-[var(--tg-muted)]">@{props.username}</p>
                      ) : props.email ? (
                        <p className="truncate text-sm text-[var(--tg-muted)]">{props.email}</p>
                      ) : null}
                    </div>
                    <Link
                      href={withLang('/profile/edit', lang)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--tg-border)] text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
                      aria-label={uk ? 'Редагувати профіль' : 'Редактировать профиль'}
                    >
                      <Pencil size={18} />
                    </Link>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center gap-2 text-sm text-[var(--tg-muted)]">
                      <Megaphone size={16} className="shrink-0" />
                      <span>
                        {personalStats.active} {uk ? 'активних' : 'активных'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-[var(--tg-muted)]">
                      <Wallet size={16} className="shrink-0" />
                      <span>
                        {uk ? 'Баланс' : 'Баланс'}: €{props.balance.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pb-4">
                <button
                  type="button"
                  onClick={() => setWalletOpen((v) => !v)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--tg-lime)] py-3 font-semibold text-[var(--tg-ink)]"
                >
                  <Wallet size={20} />
                  {uk ? 'Поповнити баланс' : 'Пополнить баланс'}
                </button>
                <Link
                  href={`${withLang('/sell', lang)}?profileType=personal`}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--tg-border)] py-3 font-semibold text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
                >
                  <Plus size={20} />
                  {t.createListing}
                </Link>
              </div>
              <div className="border-t border-[var(--tg-border)] pb-4 lg:hidden" />
            </div>

            <div className="order-2 lg:order-none lg:col-start-2 lg:row-span-4">
              {walletOpen ? (
                <div id="wallet">
                  <ProfileWallet
                    lang={lang}
                    balance={props.balance}
                    packagesBalance={props.packagesBalance}
                  />
                </div>
              ) : (
                <div id="wallet" />
              )}

              <h2 className="mb-3 text-lg font-semibold text-[var(--tg-ink)]">{t.myListings}</h2>
              <ProfileStatusFilter
                lang={lang}
                current={props.statusFilter}
                items={personalFilters.map((item) => ({
                  key: item.key,
                  value: item.value,
                  label: statusLabel(item.key, lang),
                }))}
              />

              {personalListings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-6 py-12 text-center">
                  <p className="text-[15px] font-semibold text-[var(--tg-ink)]">
                    {props.statusFilter === 'all'
                      ? t.noListings
                      : uk
                        ? 'Немає оголошень з цим статусом'
                        : 'Нет объявлений с этим статусом'}
                  </p>
                  <Link
                    href={`${withLang('/sell', lang)}?profileType=personal`}
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[var(--tg-lime)] px-5 py-2.5 text-[14px] font-semibold text-[var(--tg-ink)]"
                  >
                    <Plus size={16} />
                    {t.createListing}
                  </Link>
                </div>
              ) : (
                <ProfileListingsManager
                  listings={personalListings}
                  lang={lang}
                  editLabel={t.editListing}
                  highlightPromoId={props.promoListingId}
                />
              )}

              <div className="mt-8">
                <BusinessOwnerReviews lang={lang} />
              </div>
            </div>

            <div className="order-3 mt-8 lg:order-none lg:col-start-1 lg:mt-2">
              <ProfileMenu
                lang={lang}
                favoritesCount={props.favoritesCount}
                hasBusiness={Boolean(businessProfile)}
                publicSellerHref={props.publicSellerHref}
              />

              <form action={props.logoutAction} className="mt-3">
                <button
                  type="submit"
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--tg-border)] px-4 py-3 text-sm font-medium text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <LogOut size={18} />
                    {t.logout}
                  </span>
                </button>
              </form>
            </div>

            <div id="channel-listings" className="order-4 lg:order-none lg:col-start-2">
              <ProfileChannelListings lang={lang} />
            </div>
            {props.scrollToChannel ? (
              <script
                dangerouslySetInnerHTML={{
                  __html: `document.getElementById('channel-listings')?.scrollIntoView({behavior:'smooth',block:'start'})`,
                }}
              />
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
