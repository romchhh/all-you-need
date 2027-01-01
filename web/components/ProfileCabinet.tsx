'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDownLeft, LogOut, Pencil } from 'lucide-react';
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
import { WEB_CATEGORIES } from '@/lib/categories';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';
import { useRouter } from 'next/navigation';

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
  notice?: string;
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
  categoryFilter: string;
  personalCategories: string[];
  personalFilterStats?: ListingStats;
  initialMode?: ProfileViewMode;
};

function storageKey(userId: number) {
  return `profileViewMode:web:${userId}`;
}

function statusLabel(status: string, lang: string) {
  const map: Record<string, { ru: string; uk: string }> = {
    all: { ru: 'Все', uk: 'Всі' },
    active: { ru: 'Активные', uk: 'Активні' },
    pending_moderation: { ru: 'Модерация', uk: 'Модерація' },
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
  const router = useRouter();

  const [mode, setMode] = useState<ProfileViewMode>(
    props.initialMode === 'business' && businessProfile ? 'business' : 'personal',
  );
  const [listingTab, setListingTab] = useState<BusinessListingTab>('active');
  const [ready, setReady] = useState(Boolean(props.initialMode));
  const [walletOpen, setWalletOpen] = useState(Boolean(props.paymentSuccess));

  useEffect(() => {
    if (props.initialMode) {
      const next = props.initialMode === 'business' && businessProfile ? 'business' : 'personal';
      setMode(next);
      try {
        localStorage.setItem(storageKey(userId), next);
      } catch {
        /* ignore */
      }
      document.cookie = `tg_profile_mode=${next}; path=/; max-age=31536000; samesite=lax`;
      setReady(true);
      return;
    }
    try {
      const stored = localStorage.getItem(storageKey(userId));
      if (stored === 'business' && businessProfile) {
        setMode('business');
        document.cookie = 'tg_profile_mode=business; path=/; max-age=31536000; samesite=lax';
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, [userId, businessProfile, props.initialMode]);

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
    document.cookie = `tg_profile_mode=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  const businessStatusLabel = useMemo(() => {
    if (!businessProfile) return uk ? 'Створити' : 'Создать';
    const s = businessProfile.subscriptionStatus || 'draft';
    if (s === 'draft') return uk ? 'Чернетка' : 'Черновик';
    if (businessProfile.moderationStatus === 'pending') {
      return uk ? 'На модерації' : 'На модерации';
    }
    if (businessProfile.moderationStatus === 'rejected') {
      return uk ? 'Відхилено' : 'Отклонён';
    }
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

  const filterStats = props.personalFilterStats || personalStats;
  const personalFilters = [
    { key: 'all', value: filterStats.total },
    { key: 'active', value: filterStats.active },
    { key: 'pending_moderation', value: filterStats.pending },
    { key: 'sold', value: filterStats.sold },
    { key: 'deactivated', value: filterStats.deactivated ?? null },
    { key: 'rejected', value: filterStats.rejected ?? null },
    { key: 'expired', value: filterStats.expired ?? null },
  ];

  const bizStatsForCabinet: BusinessProfileStatsPayload = {
    ...businessAnalytics,
    activeListings: businessStatsCounts.active,
    totalListings: businessStatsCounts.total,
    pendingListings:
      typeof businessAnalytics.pendingListings === 'number'
        ? businessAnalytics.pendingListings
        : businessStatsCounts.pending,
    inactiveListings: businessStatsCounts.inactive ?? 0,
  };

  function categoryHref(slug: string) {
    const qs = new URLSearchParams();
    if (props.statusFilter && props.statusFilter !== 'all') qs.set('status', props.statusFilter);
    if (slug !== 'all') qs.set('category', slug);
    const query = qs.toString();
    return `${withLang('/profile', lang)}${query ? `?${query}` : ''}`;
  }

  const draftBusiness = businessProfile?.subscriptionStatus === 'draft';
  const pendingBusiness = businessProfile?.moderationStatus === 'pending';
  const rejectedBusiness = businessProfile?.moderationStatus === 'rejected';
  const hiddenBusiness =
    Boolean(businessProfile) &&
    businessProfile?.subscriptionStatus !== 'draft' &&
    !pendingBusiness &&
    !rejectedBusiness &&
    (businessProfile?.isPublished === false || businessProfile?.subscriptionStatus === 'expired');
  const canUseBusiness =
    Boolean(businessProfile) &&
    businessProfile?.isPublished !== false &&
    (businessProfile?.subscriptionStatus || 'draft') !== 'draft' &&
    (businessProfile?.moderationStatus || 'approved') === 'approved';
  const newBusinessListingHref = `${withLang('/sell', lang)}?profileType=${canUseBusiness ? 'business' : 'personal'}`;

  return (
    <div className="tg-container pb-28 pt-5 sm:pt-7 md:pb-16">
      {props.notice === 'moderation' ? (
        <p className="mb-5 rounded-2xl bg-[var(--tg-lime-soft)] px-4 py-3 text-[13px] text-[var(--tg-olive)]">
          {uk
            ? 'Оголошення на модерації. Редагування буде доступне після перевірки.'
            : 'Объявление на модерации. Редактирование будет доступно после проверки.'}
        </p>
      ) : null}
      {props.paymentSuccess ? (
        <p className="mb-5 rounded-2xl bg-[var(--tg-lime-soft)] px-4 py-3 text-[13px] text-[var(--tg-olive)]">
          {uk
            ? 'Оплату прийнято. Баланс або пакет оновляться за кілька секунд.'
            : 'Оплата принята. Баланс или пакет обновятся через несколько секунд.'}
        </p>
      ) : null}

      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <h1 className="tg-page-title">{uk ? 'Профіль' : 'Профиль'}</h1>
          <p className="tg-page-lead">
            {uk ? 'Оголошення, баланс і бізнес в одному кабінеті.' : 'Объявления, баланс и бизнес в одном кабинете.'}
          </p>
        </div>
      </div>

      {draftBusiness ? (
        <Link
          href={withLang('/business/edit', lang)}
          className="mb-5 flex items-center justify-between gap-3 rounded-[22px] bg-[var(--tg-lime)] px-4 py-4"
        >
          <span>
            <span className="block text-[15px] font-bold text-[var(--tg-ink)]">
              {uk ? 'Продовжити бізнес-профіль' : 'Продолжить бизнес-профиль'}
            </span>
            <span className="mt-0.5 block text-[13px] text-[var(--tg-olive)]">
              {uk ? 'Чернетка ще не опублікована' : 'Черновик ещё не опубликован'}
            </span>
          </span>
          <ArrowDownLeft size={16} className="text-[var(--tg-ink)]" />
        </Link>
      ) : null}

      {pendingBusiness ? (
        <div className="mb-5 rounded-[22px] bg-[var(--tg-lime-soft)] px-4 py-4">
          <p className="text-[15px] font-bold text-[var(--tg-ink)]">
            {uk ? 'Бізнес-профіль на модерації' : 'Бизнес-профиль на модерации'}
          </p>
          <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
            {uk
              ? 'Вітрина з’явиться в каталозі після перевірки. Оголошення від бізнесу будуть доступні після схвалення.'
              : 'Витрина появится в каталоге после проверки. Объявления от бизнеса будут доступны после одобрения.'}
          </p>
        </div>
      ) : null}

      {rejectedBusiness ? (
        <div className="mb-5 rounded-[22px] bg-[var(--tg-surface)] px-4 py-4">
          <p className="text-[15px] font-bold text-[var(--tg-ink)]">
            {uk ? 'Бізнес-профіль відхилено' : 'Бизнес-профиль отклонён'}
          </p>
          <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
            {businessProfile?.rejectionReason
              ? businessProfile.rejectionReason
              : uk
                ? 'Виправте дані профілю і надішліть його знову.'
                : 'Исправьте данные профиля и отправьте его снова.'}
          </p>
          <Link
            href={withLang('/business/edit', lang)}
            className="tg-btn-lime mt-3 inline-flex h-10 px-4 text-[13px]"
          >
            {uk ? 'Виправити профіль' : 'Исправить профиль'}
          </Link>
        </div>
      ) : null}

      {hiddenBusiness ? (
        <div className="mb-5 rounded-[22px] bg-[var(--tg-surface)] px-4 py-4">
          <p className="text-[15px] font-bold text-[var(--tg-ink)]">
            {uk ? 'Бізнес-профіль зараз неактивний' : 'Бизнес-профиль сейчас неактивен'}
          </p>
          <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
            {uk
              ? 'Вітрина прихована. Опублікуйте профіль знову або продовжіть тариф.'
              : 'Витрина скрыта. Опубликуйте профиль снова или продлите тариф.'}
          </p>
          <Link
            href={withLang('/business/edit', lang)}
            className="tg-btn-lime mt-3 inline-flex h-10 px-4 text-[13px]"
          >
            {uk ? 'Відкрити налаштування' : 'Открыть настройки'}
          </Link>
        </div>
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
            canUseBusiness={canUseBusiness}
            renderListings={() =>
              visibleBusinessListings.length === 0 ? (
                <div className="rounded-[22px] bg-[var(--tg-surface)] px-6 py-12 text-center">
                  <p className="text-[15px] font-semibold text-[var(--tg-ink)]">
                    {uk ? 'Немає оголошень у цій вкладці' : 'Нет объявлений в этой вкладке'}
                  </p>
                  <Link
                    href={newBusinessListingHref}
                    className="tg-btn-lime mt-4 inline-flex h-11 px-5 text-[14px]"
                  >
                    <span className="text-[var(--tg-ink)]">{t.createListing}</span>
                    <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" />
                  </Link>
                </div>
              ) : (
                <ProfileListingsManager
                  listings={visibleBusinessListings}
                  lang={lang}
                  editLabel={t.editListing}
                  highlightPromoId={props.promoListingId}
                  canUseBusiness={canUseBusiness}
                />
              )
            }
          />
          <div id="wallet" className="mt-8">
            <ProfileWallet lang={lang} balance={props.balance} packagesBalance={props.packagesBalance} />
          </div>
          <div className="mt-8">
            <BusinessStatsPanel lang={lang} />
          </div>
          <div className="mt-8">
            <BusinessOwnerReviews lang={lang} />
          </div>
          <ProfileMenu
            lang={lang}
            favoritesCount={props.favoritesCount}
            hasBusiness
            publicSellerHref={props.publicBusinessHref || props.publicSellerHref}
          />
          <form action={props.logoutAction} className="mt-6">
            <button
              type="submit"
              className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--tg-ink)]"
            >
              <LogOut size={16} />
              {t.logout}
            </button>
          </form>
        </>
      ) : (
        <div className="grid min-w-0 gap-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-12">
          <aside className="min-w-0 lg:sticky lg:top-24">
            <ProfileModeSwitcherRich
              mode={mode}
              onChange={changeMode}
              personalName={displayName}
              personalAvatar={avatarUrl}
              businessName={businessProfile?.businessName || (uk ? 'Бізнес' : 'Бизнес')}
              businessLogo={businessProfile?.logo}
              businessStatusLabel={businessStatusLabel}
              lang={lang}
            />

            <div className="mt-5 flex items-start gap-4">
              <UserAvatar
                src={avatarUrl}
                name={displayName}
                className="h-[72px] w-[72px] shrink-0 rounded-[22px] bg-[var(--tg-header)] text-white"
                textClassName="text-xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-[22px] font-bold tracking-tight text-[var(--tg-ink)]">
                      {displayName}
                    </h2>
                    <p className="truncate text-[13px] text-[var(--tg-muted)]">
                      {props.username ? `@${props.username}` : props.email || ''}
                    </p>
                  </div>
                  <Link
                    href={withLang('/profile/edit', lang)}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-ink)]"
                    aria-label={uk ? 'Редагувати профіль' : 'Редактировать профиль'}
                  >
                    <Pencil size={16} />
                  </Link>
                </div>
                <p className="mt-2 text-[13px] text-[var(--tg-muted)]">
                  {personalStats.active} {uk ? 'активних' : 'активных'}
                  {' · '}
                  €{props.balance.toFixed(2)}
                </p>
                {props.onPlatform ? (
                  <p className="mt-0.5 text-[12px] text-[var(--tg-muted)]">{props.onPlatform}</p>
                ) : null}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setWalletOpen((v) => !v)}
                className="tg-btn-lime h-12 w-full justify-center text-[14px]"
              >
                <span className="text-[var(--tg-ink)]">{uk ? 'Поповнити баланс' : 'Пополнить баланс'}</span>
                <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" />
              </button>
              <Link
                href={`${withLang('/sell', lang)}?profileType=personal`}
                className="inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-full border border-[var(--tg-border)] text-[14px] font-semibold text-[var(--tg-ink)]"
              >
                {t.createListing}
              </Link>
            </div>

            <div className="mt-6 hidden lg:block">
              <ProfileMenu
                lang={lang}
                favoritesCount={props.favoritesCount}
                hasBusiness={Boolean(businessProfile)}
                publicSellerHref={props.publicSellerHref}
              />
              <form action={props.logoutAction} className="mt-5">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--tg-ink)]"
                >
                  <LogOut size={16} />
                  {t.logout}
                </button>
              </form>
            </div>
          </aside>

          <div className="min-w-0">
            {walletOpen ? (
              <div id="wallet" className="mb-8">
                <ProfileWallet lang={lang} balance={props.balance} packagesBalance={props.packagesBalance} />
              </div>
            ) : (
              <div id="wallet" />
            )}

            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
                {t.myListings}
              </h2>
              <span className="text-[13px] text-[var(--tg-muted)]">{filterStats.total}</span>
            </div>

            <ProfileStatusFilter
              lang={lang}
              current={props.statusFilter}
              category={props.categoryFilter}
              items={personalFilters.map((item) => ({
                key: item.key,
                value: item.value,
                label: statusLabel(item.key, lang),
              }))}
            />

            {props.personalCategories.length > 0 ? (
              <div className="mb-5 flex max-w-full min-w-0 gap-2 overflow-x-auto pb-1 scrollbar-hide">
                <button
                  type="button"
                  onClick={() => router.push(categoryHref('all'))}
                  className={`tg-chip ${props.categoryFilter === 'all' ? 'tg-chip-on' : ''}`}
                >
                  {uk ? 'Усі розділи' : 'Все разделы'}
                </button>
                {props.personalCategories.map((slug) => {
                  const cat = WEB_CATEGORIES.find((item) => item.slug === slug);
                  if (!cat) return null;
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => router.push(categoryHref(slug))}
                      className={`tg-chip ${props.categoryFilter === slug ? 'tg-chip-on' : ''}`}
                    >
                      {t.categories[cat.localeKey]}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {personalListings.length === 0 ? (
              <div className="rounded-[22px] bg-[var(--tg-surface)] px-6 py-12 text-center">
                <p className="text-[15px] font-semibold text-[var(--tg-ink)]">
                  {props.statusFilter === 'all' && props.categoryFilter === 'all'
                    ? t.noListings
                    : uk
                      ? 'Немає оголошень за цим фільтром'
                      : 'Нет объявлений по этому фильтру'}
                </p>
                <Link
                  href={`${withLang('/sell', lang)}?profileType=personal`}
                  className="tg-btn-lime mt-4 inline-flex h-11 px-5 text-[14px]"
                >
                  <span className="text-[var(--tg-ink)]">{t.createListing}</span>
                  <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" />
                </Link>
              </div>
            ) : (
              <ProfileListingsManager
                listings={personalListings}
                lang={lang}
                editLabel={t.editListing}
                highlightPromoId={props.promoListingId}
                canUseBusiness={canUseBusiness}
              />
            )}

            <div className="mt-10">
              <BusinessOwnerReviews lang={lang} />
            </div>

            <div id="channel-listings" className="mt-10">
              <ProfileChannelListings lang={lang} />
            </div>

            <div className="mt-8 lg:hidden">
              <ProfileMenu
                lang={lang}
                favoritesCount={props.favoritesCount}
                hasBusiness={Boolean(businessProfile)}
                publicSellerHref={props.publicSellerHref}
              />
              <form action={props.logoutAction} className="mt-5">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--tg-ink)]"
                >
                  <LogOut size={16} />
                  {t.logout}
                </button>
              </form>
            </div>
            {props.scrollToChannel ? (
              <script
                dangerouslySetInnerHTML={{
                  __html: `document.getElementById('channel-listings')?.scrollIntoView({behavior:'smooth',block:'start'})`,
                }}
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
