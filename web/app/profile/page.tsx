import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ExternalLink,
  Heart,
  HelpCircle,
  LogOut,
  Pencil,
  Plus,
  Shield,
  Star,
} from 'lucide-react';
import { ProfileListingsManager } from '@/components/ProfileListingsManager';
import { ProfileWallet } from '@/components/ProfileWallet';
import { ProfileChannelListings } from '@/components/ProfileChannelListings';
import { UserAvatar } from '@/components/UserAvatar';
import { getSessionUser } from '@/lib/session-user';
import { getUserListingStats, listCatalog } from '@/lib/listings';
import { listFavoriteIds } from '@/lib/favorites';
import { getLocale, type Lang } from '@/lib/i18n';
import { logout } from '@/lib/auth-actions';
import { formatMemberSinceMonth, formatOnPlatform } from '@/lib/member-since';
import { pageMetadata } from '@/lib/seo';
import { toPublicUrl } from '@/lib/media';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { businessHref, sellerHref } from '@/lib/urls';

type PageProps = {
  searchParams?:
    | Promise<{
        lang?: string;
        city?: string;
        status?: string;
        payment?: string;
        promo?: string;
        tab?: string;
      }>
    | {
        lang?: string;
        city?: string;
        status?: string;
        payment?: string;
        promo?: string;
        tab?: string;
      };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Профіль' : 'Профиль',
    description: lang === 'uk' ? 'Особистий кабінет TradeGround' : 'Личный кабинет TradeGround',
    path: '/profile',
    noIndex: true,
    lang,
  });
}

function statusLabel(status: string, lang: Lang) {
  const map: Record<string, { ru: string; uk: string }> = {
    all: { ru: 'Все', uk: 'Усі' },
    active: { ru: 'Активные', uk: 'Активні' },
    pending_moderation: { ru: 'На модерации', uk: 'На модерації' },
    sold: { ru: 'Проданные', uk: 'Продані' },
    deactivated: { ru: 'Снятые', uk: 'Зняті' },
    rejected: { ru: 'Отклонённые', uk: 'Відхилені' },
    expired: { ru: 'Истекшие', uk: 'Закінчені' },
  };
  return map[status]?.[lang] || status;
}

export default async function ProfilePage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const uk = lang === 'uk';
  const t = getLocale(lang);
  const user = await getSessionUser();
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile', lang))}`,
    );
  }

  const statusFilter =
    sp?.status === 'active' ||
    sp?.status === 'pending_moderation' ||
    sp?.status === 'sold' ||
    sp?.status === 'deactivated' ||
    sp?.status === 'rejected' ||
    sp?.status === 'expired'
      ? sp.status
      : 'all';

  const [listings, stats, favoriteIds] = await Promise.all([
    listCatalog({ lang, userId: user.id, status: statusFilter, limit: 60 }),
    getUserListingStats(user.id),
    listFavoriteIds(user.id),
  ]);

  const displayName =
    user.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email || 'User';
  const avatarUrl = user.avatar ? toPublicUrl(user.avatar) : null;
  const onPlatform = formatOnPlatform(user.createdAt, lang);
  const sinceMonth = formatMemberSinceMonth(user.createdAt, lang);
  const publicSellerHref = withLang(sellerHref(user.id, displayName), lang);
  const publicBusinessHref = user.businessProfile
    ? withLang(businessHref(user.businessProfile.id, user.businessProfile.businessName), lang)
    : null;

  const filters = [
    { key: 'all' as const, value: stats.total },
    { key: 'active' as const, value: stats.active },
    { key: 'pending_moderation' as const, value: stats.pending },
    { key: 'sold' as const, value: stats.sold },
    { key: 'deactivated' as const, value: null as number | null },
    { key: 'rejected' as const, value: null as number | null },
    { key: 'expired' as const, value: null as number | null },
  ];

  const quickStats = [
    {
      label: uk ? 'Баланс' : 'Баланс',
      value: `€${Number(user.balance || 0).toFixed(2)}`,
    },
    {
      label: uk ? 'Пакети' : 'Пакеты',
      value: String(user.listingPackagesBalance),
    },
    {
      label: t.views,
      value: String(stats.views),
    },
    {
      label: t.favorites,
      value: String(favoriteIds.length),
      href: withLang('/favorites', lang),
    },
  ];

  return (
    <div className="pb-12 sm:pb-16">
      <section className="bg-[var(--tg-header)] text-white">
        <div className="tg-container py-7 sm:py-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <UserAvatar
                src={avatarUrl}
                name={displayName}
                className="h-[72px] w-[72px] shrink-0 rounded-[22px] bg-white/10 text-white ring-2 ring-[var(--tg-lime)]/40 sm:h-24 sm:w-24 sm:rounded-[28px]"
                textClassName="text-2xl sm:text-[26px]"
              />
              <div className="min-w-0 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--tg-lime)]">
                  {uk ? 'Особистий кабінет' : 'Личный кабинет'}
                </p>
                <h1 className="mt-1 truncate text-[28px] font-bold tracking-tight sm:text-[36px]">
                  {displayName}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-white/65">
                  {user.email ? <span className="truncate">{user.email}</span> : null}
                  {user.phone ? <span>{user.phone}</span> : null}
                  {user.username ? <span>@{user.username}</span> : null}
                </div>
                <p className="mt-2.5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-white/80">
                  <span className="inline-flex items-center gap-1.5">
                    <Star
                      size={14}
                      className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                      aria-hidden
                    />
                    {Number(user.rating || 5).toFixed(1)}
                  </span>
                  <span className="text-white/40">·</span>
                  <span>
                    {user.reviewsCount} {t.reviews}
                  </span>
                </p>
                {onPlatform ? (
                  <p className="mt-2 text-[13px] text-white/70">{onPlatform}</p>
                ) : null}
                {sinceMonth ? (
                  <p className="mt-0.5 text-[12px] text-white/45">
                    {t.memberSince} {sinceMonth}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link href={withLang('/sell', lang)} className="tg-btn-lime h-11 px-5 text-[13px]">
                <Plus size={15} className="text-[var(--tg-ink)]" />
                <span className="text-[var(--tg-ink)]">{t.createListing}</span>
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
                href={publicSellerHref}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 text-[13px] font-semibold text-white hover:bg-white/10"
              >
                <ExternalLink size={14} />
                {uk ? 'Як бачать інші' : 'Как видят другие'}
              </Link>
              <form action={logout}>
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

      <div className="tg-container -mt-4 sm:-mt-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickStats.map((stat) => {
            const body = (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--tg-muted)]">
                  {stat.label}
                </p>
                <p className="mt-1 truncate text-[22px] font-bold text-[var(--tg-ink)]">
                  {stat.value}
                </p>
              </>
            );
            return 'href' in stat && stat.href ? (
              <Link
                key={stat.label}
                href={stat.href}
                className="rounded-[20px] border border-[var(--tg-border)] bg-white px-4 py-4 shadow-[0_8px_24px_rgba(20,30,20,0.04)] transition-colors hover:border-[var(--tg-olive)]/30"
              >
                {body}
              </Link>
            ) : (
              <div
                key={stat.label}
                className="rounded-[20px] border border-[var(--tg-border)] bg-white px-4 py-4 shadow-[0_8px_24px_rgba(20,30,20,0.04)]"
              >
                {body}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={withLang('/profile/analytics', lang)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3.5 py-2 text-[12px] font-medium text-[var(--tg-ink)]"
          >
            {uk ? 'Аналітика' : 'Аналитика'}
          </Link>
          <Link
            href={withLang('/subscriptions', lang)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3.5 py-2 text-[12px] font-medium text-[var(--tg-ink)]"
          >
            {uk ? 'Підписки на міста' : 'Подписки на города'}
          </Link>
          <Link
            href={withLang('/favorites', lang)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3.5 py-2 text-[12px] font-medium text-[var(--tg-ink)]"
          >
            <Heart size={14} />
            {t.favorites}
          </Link>
          <Link
            href={withLang('/business/edit', lang)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3.5 py-2 text-[12px] font-medium text-[var(--tg-ink)]"
          >
            {t.businessCabinet}
          </Link>
          <Link
            href={withLang('/help', lang)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3.5 py-2 text-[12px] font-medium text-[var(--tg-ink)]"
          >
            <HelpCircle size={14} />
            {uk ? 'Допомога' : 'Помощь'}
          </Link>
          <Link
            href={withLang('/privacy', lang)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3.5 py-2 text-[12px] font-medium text-[var(--tg-ink)]"
          >
            <Shield size={14} />
            {t.footerLegal.privacy}
          </Link>
        </div>

        {sp?.payment === 'success' ? (
          <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
            {uk
              ? 'Оплату прийнято. Баланс або пакет оновляться за кілька секунд.'
              : 'Оплата принята. Баланс или пакет обновятся через несколько секунд.'}
          </p>
        ) : null}

        <ProfileWallet
          lang={lang}
          balance={Number(user.balance || 0)}
          packagesBalance={user.listingPackagesBalance || 0}
        />

        {user.businessProfile ? (
          <div className="mt-4 flex flex-col gap-3 rounded-[20px] border border-[var(--tg-border)] bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tg-muted)]">
                {t.businessCabinet}
              </p>
              <p className="mt-1 text-[15px] font-semibold text-[var(--tg-ink)]">
                {user.businessProfile.businessName}
              </p>
              <p className="text-[12px] text-[var(--tg-muted)]">
                {user.businessProfile.subscriptionStatus}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {publicBusinessHref ? (
                <Link
                  href={publicBusinessHref}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] px-3.5 py-2 text-[12px] font-semibold text-[var(--tg-ink)]"
                >
                  <ExternalLink size={13} />
                  {uk ? 'Публічна сторінка' : 'Публичная страница'}
                </Link>
              ) : null}
              <Link
                href={withLang('/business/edit', lang)}
                className="tg-btn-lime h-9 px-4 text-[12px]"
              >
                <span className="text-[var(--tg-ink)]">{uk ? 'Керувати' : 'Управлять'}</span>
              </Link>
            </div>
          </div>
        ) : null}

        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
              {t.myListings}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
              {uk
                ? 'Керуйте статусом і редагуйте оголошення'
                : 'Управляйте статусом и редактируйте объявления'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <Link
                key={item.key}
                href={`${withLang('/profile', lang)}?status=${item.key}`}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold transition-colors ${
                  statusFilter === item.key
                    ? 'bg-[var(--tg-header)] text-white'
                    : 'border border-[var(--tg-border)] bg-white text-[var(--tg-muted)] hover:text-[var(--tg-ink)]'
                }`}
              >
                {statusLabel(item.key, lang)}
                {item.value != null ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      statusFilter === item.key ? 'bg-white/15' : 'bg-[var(--tg-surface)]'
                    }`}
                  >
                    {item.value}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        </div>

        {listings.length === 0 ? (
          <div className="mt-6 rounded-[24px] border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-6 py-14 text-center">
            <p className="text-[16px] font-semibold text-[var(--tg-ink)]">
              {statusFilter === 'all'
                ? t.noListings
                : uk
                  ? 'Немає оголошень з цим статусом'
                  : 'Нет объявлений с этим статусом'}
            </p>
            <p className="mx-auto mt-2 max-w-sm text-[13px] text-[var(--tg-muted)]">
              {statusFilter === 'all'
                ? uk
                  ? 'Створіть перше оголошення — воно з’явиться тут після модерації.'
                  : 'Создайте первое объявление — оно появится здесь после модерации.'
                : uk
                  ? 'Спробуйте інший фільтр або створіть нове оголошення.'
                  : 'Попробуйте другой фильтр или создайте новое объявление.'}
            </p>
            <Link
              href={withLang('/sell', lang)}
              className="tg-btn-lime mt-5 inline-flex h-11 px-5 text-[14px]"
            >
              <Plus size={16} className="text-[var(--tg-ink)]" />
              <span className="text-[var(--tg-ink)]">{t.createListing}</span>
            </Link>
          </div>
        ) : (
          <div className="mt-6">
            <ProfileListingsManager
              listings={listings}
              lang={lang}
              editLabel={t.editListing}
              highlightPromoId={sp?.promo ? Number(sp.promo) : undefined}
            />
          </div>
        )}

        <div id="channel-listings">
          <ProfileChannelListings lang={lang} />
        </div>
        {sp?.tab === 'channel' ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `document.getElementById('channel-listings')?.scrollIntoView({behavior:'smooth',block:'start'})`,
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
