import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Heart, HelpCircle, LogOut, Pencil, Plus, Shield, Star } from 'lucide-react';
import { ProfileListingsManager } from '@/components/ProfileListingsManager';
import { getSessionUser } from '@/lib/session-user';
import { getUserListingStats, listCatalog } from '@/lib/listings';
import { listFavoriteIds } from '@/lib/favorites';
import { getLocale, type Lang } from '@/lib/i18n';
import { logout } from '@/lib/auth-actions';
import { pageMetadata } from '@/lib/seo';
import { toPublicUrl } from '@/lib/media';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

export const metadata: Metadata = pageMetadata({
  title: 'Профиль',
  description: 'Личный кабинет TradeGround',
  path: '/profile',
  noIndex: true,
});

type PageProps = {
  searchParams?:
    | Promise<{ lang?: string; city?: string; status?: string }>
    | { lang?: string; city?: string; status?: string };
};

function statusLabel(status: string, lang: Lang) {
  const map: Record<string, { ru: string; uk: string }> = {
    all: { ru: 'Все', uk: 'Усі' },
    active: { ru: 'Активные', uk: 'Активні' },
    pending_moderation: { ru: 'На модерации', uk: 'На модерації' },
    sold: { ru: 'Проданные', uk: 'Продані' },
    deactivated: { ru: 'Снятые', uk: 'Зняті' },
    rejected: { ru: 'Отклонённые', uk: 'Відхилені' },
  };
  return map[status]?.[lang] || status;
}

export default async function ProfilePage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const uk = lang === 'uk';
  const t = getLocale(lang);
  const user = await getSessionUser();
  if (!user) redirect(`${withLang('/login', lang)}?callbackUrl=/profile`);

  const statusFilter =
    sp?.status === 'active' ||
    sp?.status === 'pending_moderation' ||
    sp?.status === 'sold' ||
    sp?.status === 'deactivated' ||
    sp?.status === 'rejected'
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
  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString(uk ? 'uk-UA' : 'ru-RU')
    : '';

  const filters = [
    { key: 'all' as const, value: stats.total },
    { key: 'active' as const, value: stats.active },
    { key: 'pending_moderation' as const, value: stats.pending },
    { key: 'sold' as const, value: stats.sold },
    { key: 'deactivated' as const, value: null as number | null },
    { key: 'rejected' as const, value: null as number | null },
  ];

  return (
    <div className="tg-container py-6 sm:py-10">
      <section className="overflow-hidden rounded-[28px] bg-[var(--tg-header)] text-white">
        <div className="flex flex-col gap-6 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-9">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-2xl font-bold ring-2 ring-[var(--tg-lime)]/40">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                displayName.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--tg-lime)]">
                {uk ? 'Профіль' : 'Профиль'}
              </p>
              <h1 className="mt-1 truncate text-[26px] font-bold tracking-tight sm:text-[32px]">
                {displayName}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-white/70">
                {user.email ? <span className="truncate">{user.email}</span> : null}
                {user.phone ? <span>{user.phone}</span> : null}
                {user.username ? <span>@{user.username}</span> : null}
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-white/80">
                <Star size={14} className="fill-[var(--tg-star)] text-[var(--tg-star)]" aria-hidden />
                {Number(user.rating || 5).toFixed(1)}
                <span className="text-white/50">·</span>
                {user.reviewsCount} {t.reviews}
                {memberSince ? (
                  <>
                    <span className="text-white/50">·</span>
                    {memberSince}
                  </>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 sm:justify-end">
            <Link
              href={withLang('/profile/edit', lang)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)]"
            >
              <Pencil size={14} className="text-[var(--tg-ink)]" />
              <span className="text-[var(--tg-ink)]">
                {uk ? 'Редагувати профіль' : 'Редактировать профиль'}
              </span>
            </Link>
            <Link
              href={withLang('/sell', lang)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tg-lime)] px-4 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)]"
            >
              <Plus size={15} className="text-[var(--tg-ink)]" />
              <span className="text-[var(--tg-ink)]">{t.createListing}</span>
            </Link>
            <Link
              href={withLang('/favorites', lang)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-white/10"
            >
              <Heart size={14} />
              {t.favorites}
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[11px]">
                {favoriteIds.length}
              </span>
            </Link>
            <Link
              href={withLang('/business/edit', lang)}
              className="inline-flex rounded-full border border-white/20 bg-white/5 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-white/10"
            >
              {t.businessCabinet}
            </Link>
            <form action={logout}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2.5 text-[13px] font-medium text-white/70 hover:text-white"
              >
                <LogOut size={14} />
                {t.logout}
              </button>
            </form>
          </div>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: uk ? 'Баланс' : 'Баланс',
            value: `€${Number(user.balance || 0).toFixed(2)}`,
            href: null as string | null,
          },
          {
            label: uk ? 'Пакети' : 'Пакеты',
            value: String(user.listingPackagesBalance),
            href: null,
          },
          {
            label: t.myListings,
            value: String(stats.total),
            href: `${withLang('/profile', lang)}?status=all`,
          },
          {
            label: statusLabel('active', lang),
            value: String(stats.active),
            href: `${withLang('/profile', lang)}?status=active`,
          },
          {
            label: statusLabel('pending_moderation', lang),
            value: String(stats.pending),
            href: `${withLang('/profile', lang)}?status=pending_moderation`,
          },
          { label: t.views, value: String(stats.views), href: null },
        ].map((stat) => {
          const inner = (
            <>
              <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--tg-muted)]">
                {stat.label}
              </p>
              <p className="mt-1 truncate text-[20px] font-bold text-[var(--tg-ink)] sm:text-[22px]">
                {stat.value}
              </p>
            </>
          );
          return stat.href ? (
            <Link
              key={stat.label}
              href={stat.href}
              className="rounded-2xl border border-[var(--tg-border)] bg-white px-4 py-4 transition-colors hover:border-[var(--tg-olive)]/30 hover:bg-[var(--tg-surface)]"
            >
              {inner}
            </Link>
          ) : (
            <div
              key={stat.label}
              className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] px-4 py-4"
            >
              {inner}
            </div>
          );
        })}
      </div>

      {user.businessProfile ? (
        <div className="mt-4 rounded-2xl border border-[var(--tg-border)] bg-white px-4 py-3 text-[13px] text-[var(--tg-muted)]">
          {t.businessCabinet}:{' '}
          <span className="font-semibold text-[var(--tg-ink)]">
            {user.businessProfile.businessName}
          </span>
          {' · '}
          {user.businessProfile.subscriptionStatus}
          {' · '}
          <Link href={withLang('/business/edit', lang)} className="font-semibold text-[var(--tg-olive)]">
            {uk ? 'Керувати' : 'Управлять'}
          </Link>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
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
        <Link
          href={withLang('/rules', lang)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3.5 py-2 text-[12px] font-medium text-[var(--tg-ink)]"
        >
          {t.footerLegal.rules}
        </Link>
      </div>

      <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-[22px] font-bold text-[var(--tg-ink)] sm:text-[24px]">{t.myListings}</h2>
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
        <div className="mt-6 rounded-[24px] border border-dashed border-[var(--tg-border)] bg-[#fafbf8] px-6 py-14 text-center">
          <p className="text-[16px] font-semibold text-[var(--tg-ink)]">{t.noListings}</p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] text-[var(--tg-muted)]">
            {uk
              ? 'Створіть перше оголошення — воно з’явиться тут після модерації.'
              : 'Создайте первое объявление — оно появится здесь после модерации.'}
          </p>
          <Link
            href={withLang('/sell', lang)}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--tg-lime)] px-5 py-3 text-[14px] font-semibold text-[var(--tg-ink)]"
          >
            <Plus size={16} className="text-[var(--tg-ink)]" />
            <span className="text-[var(--tg-ink)]">{t.createListing}</span>
          </Link>
        </div>
      ) : (
        <div className="mt-6">
          <ProfileListingsManager listings={listings} lang={lang} editLabel={t.editListing} />
        </div>
      )}
    </div>
  );
}
