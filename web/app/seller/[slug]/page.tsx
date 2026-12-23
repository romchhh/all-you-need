import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Building2, ChevronRight, MapPin, Send, Star } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { RevealPhone } from '@/components/RevealPhone';
import { UserAvatar } from '@/components/UserAvatar';
import { getLocale, type Lang } from '@/lib/i18n';
import { formatMemberSinceMonth, formatOnPlatform } from '@/lib/member-since';
import { withLang } from '@/lib/locale-path';
import { getRequestLang } from '@/lib/request-lang';
import { pageMetadata } from '@/lib/seo';
import { getSellerPublicProfile } from '@/lib/sellers';
import { parseSellerParam, sellerHref } from '@/lib/urls';
import { listPublicReviews } from '@/lib/reviews';
import { reviewsCountLabel } from '@/lib/catalog-filters';
import { requireSessionUserId } from '@/lib/session-user';
import { prisma } from '@/lib/prisma';
import { BusinessReviewsSection } from '@/components/BusinessReviewsSection';
import { hydrateFavoriteFlags } from '@/lib/hydrate-favorites';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?: Promise<{ lang?: string; page?: string }> | { lang?: string; page?: string };
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const id = parseSellerParam(p?.slug || '');
  const seller = id != null ? await getSellerPublicProfile(id, lang) : null;
  if (!seller) {
    return pageMetadata({
      title: lang === 'uk' ? 'Продавець' : 'Продавец',
      description: 'TradeGround',
      path: '/seller',
      noIndex: true,
      lang,
    });
  }
  return pageMetadata({
    title: seller.name,
    description:
      lang === 'uk'
        ? `Оголошення продавця ${seller.name} на TradeGround`
        : `Объявления продавца ${seller.name} на TradeGround`,
    path: seller.href,
    image: seller.avatar,
    lang,
  });
}

export default async function SellerPage({ params, searchParams }: PageProps) {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const raw = p?.slug || '';
  const id = parseSellerParam(raw);
  if (id == null) notFound();

  const page = Math.max(1, Number(sp?.page || 1) || 1);
  const pageSize = 24;
  const sellerRaw = await getSellerPublicProfile(id, lang, {
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });
  if (!sellerRaw) notFound();
  const seller = {
    ...sellerRaw,
    listings: await hydrateFavoriteFlags(sellerRaw.listings),
  };

  const canonical = sellerHref(seller.id, seller.name);
  if (raw !== canonical.replace(/^\/seller\//, '')) {
    redirect(withLang(canonical, lang));
  }

  const onPlatform = formatOnPlatform(seller.memberSince, lang);
  const sinceMonth = formatMemberSinceMonth(seller.memberSince, lang);
  const telegramHref = seller.username
    ? `https://t.me/${seller.username}?text=${encodeURIComponent(
        lang === 'uk'
          ? `👋 Вітаю! Пишу вам з профілю TradeGround: ${seller.name}`
          : `👋 Здравствуйте! Пишу вам из профиля TradeGround: ${seller.name}`,
      )}`
    : null;

  const viewerId = await requireSessionUserId();
  const reviews = await listPublicReviews(seller.id, 30);
  const existingReview =
    viewerId != null
      ? await prisma.review.findFirst({
          where: { userId: viewerId, targetId: seller.id },
          select: { id: true },
        })
      : null;

  return (
    <article className="pb-12 sm:pb-16">
      <div className="bg-[var(--tg-header)] text-white">
        <div className="tg-container py-7 sm:py-10">
          <div className="mb-6 flex items-center gap-2 text-[13px] text-white/55">
            <Link href={withLang('/', lang)} className="hover:text-white">
              TradeGround
            </Link>
            <ChevronRight size={14} />
            <span className="text-white/90">{seller.name}</span>
          </div>

          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-start gap-4">
              <UserAvatar
                src={seller.avatar}
                name={seller.name}
                className="h-[72px] w-[72px] shrink-0 rounded-[22px] bg-white/10 text-white ring-2 ring-[var(--tg-lime)]/35 sm:h-24 sm:w-24 sm:rounded-[28px]"
                textClassName="text-[22px] sm:text-[26px]"
              />
              <div className="min-w-0 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--tg-lime)]">
                  {t.seller}
                </p>
                <h1 className="mt-1 text-[28px] font-bold tracking-tight sm:text-[36px]">
                  {seller.name}
                </h1>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-white/70">
                  {seller.username ? <span>@{seller.username}</span> : null}
                  {seller.city ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={14} className="text-[var(--tg-lime)]" aria-hidden />
                      {seller.city}
                    </span>
                  ) : null}
                  {seller.reviewsCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-white">
                      <Star
                        size={14}
                        className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                        aria-hidden
                      />
                      <span className="font-semibold">{seller.rating.toFixed(1)}</span>
                      <span className="text-white/55">
                        ({seller.reviewsCount} {reviewsCountLabel(seller.reviewsCount, lang)})
                      </span>
                    </span>
                  ) : (
                    <span className="text-white/55">
                      {lang === 'uk' ? 'Поки немає відгуків' : 'Пока нет отзывов'}
                    </span>
                  )}
                </div>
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
              {seller.phone ? <RevealPhone phone={seller.phone} lang={lang} /> : null}
              {telegramHref ? (
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 text-[13px] font-semibold text-white hover:bg-white/15"
                >
                  <Send size={15} aria-hidden />
                  Telegram
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="tg-container -mt-4 sm:-mt-5">
        {seller.business ? (
          <Link
            href={withLang(seller.business.href, lang)}
            className="flex items-center gap-3 rounded-[22px] border border-[var(--tg-border)] bg-white px-4 py-4 shadow-[0_8px_30px_rgba(20,30,20,0.04)] transition-colors hover:border-[var(--tg-olive)]/40 sm:px-5"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--tg-surface)] text-[var(--tg-olive)]">
              <Building2 size={20} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tg-muted)]">
                {t.businessSeller}
              </p>
              <p className="truncate text-[16px] font-semibold text-[var(--tg-ink)]">
                {seller.business.name}
              </p>
              <p className="text-[12px] text-[var(--tg-muted)]">{seller.business.city}</p>
            </div>
            <span className="text-[12px] font-semibold text-[var(--tg-olive)]">{t.openProfile}</span>
          </Link>
        ) : null}

        <section className="mt-8 sm:mt-10">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
                {t.sellerListings}
              </h2>
              <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
                {lang === 'uk' ? 'Активні оголошення продавця' : 'Активные объявления продавца'}
              </p>
            </div>
            {seller.activeCount > 0 ? (
              <span className="rounded-full bg-[var(--tg-surface)] px-3 py-1 text-[13px] font-medium text-[var(--tg-muted)]">
                {seller.activeCount}
              </span>
            ) : null}
          </div>
          {seller.listings.length === 0 ? (
            <div className="mt-5 rounded-[24px] border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-6 py-12 text-center text-[14px] text-[var(--tg-muted)]">
              {t.noListings}
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {seller.listings.map((card) => (
                <ProductCard key={card.id} card={card} />
              ))}
            </div>
          )}
          {page > 1 || seller.activeCount > page * pageSize ? (
            <div className="mt-6 flex justify-center gap-2">
              {page > 1 ? (
                <Link
                  href={page === 2 ? withLang(canonical, lang) : `${withLang(canonical, lang)}?page=${page - 1}`}
                  className="rounded-full border border-[var(--tg-border)] bg-white px-5 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
                >
                  {lang === 'uk' ? 'Назад' : 'Назад'}
                </Link>
              ) : null}
              {seller.activeCount > page * pageSize ? (
                <Link
                  href={`${withLang(canonical, lang)}?page=${page + 1}`}
                  className="rounded-full border border-[var(--tg-border)] bg-white px-5 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
                >
                  {lang === 'uk' ? 'Далі' : 'Дальше'}
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>

        <BusinessReviewsSection
          lang={lang}
          targetUserId={seller.id}
          initialReviews={reviews}
          viewerHasReviewed={Boolean(existingReview)}
          isLoggedIn={viewerId != null}
          isOwnProfile={viewerId != null && viewerId === seller.id}
          businessName={seller.name}
          replyLabel={lang === 'uk' ? 'Відповідь продавця' : 'Ответ продавца'}
        />
      </div>
    </article>
  );
}
