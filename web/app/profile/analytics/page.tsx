import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { pageMetadata } from '@/lib/seo';
import type { Lang } from '@/lib/i18n';
import { prisma } from '@/lib/prisma';
import { listingHref } from '@/lib/urls';
import { formatListingStatus, formatPromotionLabel } from '@/lib/listing-status';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Аналітика' : 'Аналитика',
    description: lang === 'uk' ? 'Статистика оголошень' : 'Статистика объявлений',
    path: '/profile/analytics',
    noIndex: true,
    lang,
  });
}

export default async function ProfileAnalyticsPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const uk = lang === 'uk';
  const user = await getSessionUser();
  if (!user) {
    redirect(
      `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile/analytics', lang))}`,
    );
  }

  const [listings, totals] = await Promise.all([
    prisma.listing.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        title: true,
        status: true,
        views: true,
        profileType: true,
        promotionType: true,
        promotionEnds: true,
      },
      orderBy: { views: 'desc' },
      take: 100,
    }),
    prisma.listing.findMany({
      where: { userId: user.id },
      select: { status: true, views: true, promotionType: true, promotionEnds: true },
    }),
  ]);

  const totalViews = totals.reduce((s, l) => s + (l.views || 0), 0);
  const activeCount = totals.filter((l) => l.status === 'active' || l.status === 'approved').length;
  const promoCount = totals.filter(
    (l) => l.promotionType && l.promotionEnds && l.promotionEnds > new Date(),
  ).length;

  return (
    <div className="tg-container py-8 sm:py-12">
      <Link
        href={withLang('/profile', lang)}
        className="text-[13px] font-medium text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
      >
        ← {uk ? 'До профілю' : 'К профилю'}
      </Link>
      <h1 className="tg-page-title mt-2">
        {uk ? 'Аналітика оголошень' : 'Аналитика объявлений'}
      </h1>
      <p className="tg-page-lead">
        {uk ? 'Перегляди, статуси і реклама ваших оголошень.' : 'Просмотры, статусы и реклама ваших объявлений.'}
      </p>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[22px] bg-[var(--tg-surface)] px-4 py-4">
          <p className="text-[12px] font-semibold text-[var(--tg-olive)]">
            {uk ? 'Перегляди' : 'Просмотры'}
          </p>
          <p className="mt-1 text-[28px] font-bold tracking-tight text-[var(--tg-ink)]">{totalViews}</p>
        </div>
        <div className="rounded-[22px] bg-[var(--tg-surface)] px-4 py-4">
          <p className="text-[12px] font-semibold text-[var(--tg-olive)]">
            {uk ? 'Активні' : 'Активные'}
          </p>
          <p className="mt-1 text-[28px] font-bold tracking-tight text-[var(--tg-ink)]">{activeCount}</p>
        </div>
        <div className="rounded-[22px] bg-[var(--tg-surface)] px-4 py-4">
          <p className="text-[12px] font-semibold text-[var(--tg-olive)]">
            {uk ? 'З рекламою' : 'С рекламой'}
          </p>
          <p className="mt-1 text-[28px] font-bold tracking-tight text-[var(--tg-ink)]">{promoCount}</p>
        </div>
      </div>

      <div className="mt-8 overflow-x-auto rounded-[24px] border border-[var(--tg-border)] bg-white">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="bg-[var(--tg-surface)] text-[11px] uppercase tracking-wide text-[var(--tg-muted)]">
            <tr>
              <th className="px-4 py-3 font-semibold">{uk ? 'Оголошення' : 'Объявление'}</th>
              <th className="px-4 py-3 font-semibold">{uk ? 'Профіль' : 'Профиль'}</th>
              <th className="px-4 py-3 font-semibold">{uk ? 'Статус' : 'Статус'}</th>
              <th className="px-4 py-3 font-semibold">{uk ? 'Перегляди' : 'Просмотры'}</th>
              <th className="px-4 py-3 font-semibold">{uk ? 'Реклама' : 'Реклама'}</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id} className="border-t border-[var(--tg-border)]">
                <td className="px-4 py-3">
                  <Link
                    href={withLang(listingHref(l.id, l.title), lang)}
                    className="font-medium text-[var(--tg-ink)] hover:underline"
                  >
                    {l.title}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <span className="tg-chip h-6 px-2 text-[11px]">
                    {l.profileType === 'business' ? (uk ? 'Бізнес' : 'Бизнес') : uk ? 'Особисте' : 'Личное'}
                  </span>
                </td>
                <td className="px-4 py-3 text-[var(--tg-muted)]">{formatListingStatus(l.status, lang)}</td>
                <td className="px-4 py-3 font-semibold text-[var(--tg-ink)]">{l.views || 0}</td>
                <td className="px-4 py-3 text-[var(--tg-muted)]">
                  {l.promotionType && l.promotionEnds && l.promotionEnds > new Date()
                    ? formatPromotionLabel(l.promotionType, lang)
                    : '—'}
                </td>
              </tr>
            ))}
            {listings.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[var(--tg-muted)]">
                  {uk ? 'Поки немає оголошень' : 'Пока нет объявлений'}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
