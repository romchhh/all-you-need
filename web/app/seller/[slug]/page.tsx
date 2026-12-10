import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Building2, ChevronRight, MapPin, Phone, Star } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { getLocale, type Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';
import { getRequestLang } from '@/lib/request-lang';
import { pageMetadata } from '@/lib/seo';
import { getSellerPublicProfile } from '@/lib/sellers';
import { parseSellerParam, sellerHref } from '@/lib/urls';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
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

  const seller = await getSellerPublicProfile(id, lang);
  if (!seller) notFound();

  const canonical = sellerHref(seller.id, seller.name);
  if (raw !== canonical.replace(/^\/seller\//, '')) {
    redirect(withLang(canonical, lang));
  }

  const memberLabel = seller.memberSince.toLocaleDateString(lang === 'uk' ? 'uk-UA' : 'ru-RU', {
    month: 'long',
    year: 'numeric',
  });

  const contactHref = seller.phone
    ? `tel:${seller.phone}`
    : seller.username
      ? `https://t.me/${seller.username}`
      : null;

  return (
    <article className="tg-container py-8 sm:py-12">
      <div className="mb-5 flex items-center gap-2 text-[13px] text-[#9ca3af]">
        <Link href={withLang('/', lang)} className="hover:text-[var(--tg-ink)]">
          TradeGround
        </Link>
        <ChevronRight size={14} />
        <span className="text-[var(--tg-ink)]">{seller.name}</span>
      </div>

      <div className="rounded-[24px] border border-[var(--tg-border)] bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-[18px] font-bold text-white sm:h-20 sm:w-20">
              {seller.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={seller.avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                seller.name.slice(0, 1).toUpperCase()
              )}
            </div>
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#9ca3af]">
                {t.seller}
              </p>
              <h1 className="mt-1 text-[24px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
                {seller.name}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--tg-muted)]">
                {seller.username ? <span>@{seller.username}</span> : null}
                {seller.city ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={14} aria-hidden />
                    {seller.city}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1 text-[var(--tg-ink)]">
                  <Star size={14} className="fill-[var(--tg-star)] text-[var(--tg-star)]" aria-hidden />
                  <span className="font-medium">{seller.rating.toFixed(1)}</span>
                  <span className="text-[var(--tg-muted)]">
                    ({seller.reviewsCount} {t.reviews})
                  </span>
                </span>
              </div>
              <p className="mt-2 text-[13px] text-[var(--tg-muted)]">
                {t.memberSince} {memberLabel}
              </p>
            </div>
          </div>

          {contactHref ? (
            <a
              href={contactHref}
              className="tg-btn-lime inline-flex h-11 items-center justify-center px-5 text-[13px]"
            >
              <span className="text-[var(--tg-ink)]">{t.contactSeller}</span>
            </a>
          ) : null}
        </div>

        {seller.business ? (
          <Link
            href={withLang(seller.business.href, lang)}
            className="mt-5 flex items-center gap-3 rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] px-4 py-3 transition-colors hover:border-[var(--tg-olive)]/40"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[var(--tg-olive)]">
              <Building2 size={18} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--tg-muted)]">
                {t.businessSeller}
              </p>
              <p className="truncate text-[15px] font-semibold text-[var(--tg-ink)]">
                {seller.business.name}
              </p>
              <p className="text-[12px] text-[var(--tg-muted)]">{seller.business.city}</p>
            </div>
            <span className="text-[12px] font-medium text-[var(--tg-olive)]">{t.openProfile}</span>
          </Link>
        ) : null}
      </div>

      <section className="mt-10 sm:mt-12">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[18px] font-semibold text-[var(--tg-ink)] sm:text-[20px]">
            {t.sellerListings}
          </h2>
          {seller.activeCount > 0 ? (
            <span className="text-[13px] text-[var(--tg-muted)]">{seller.activeCount}</span>
          ) : null}
        </div>
        {seller.listings.length === 0 ? (
          <p className="mt-4 text-[14px] text-[var(--tg-muted)]">{t.noListings}</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {seller.listings.map((card) => (
              <ProductCard key={card.id} card={card} />
            ))}
          </div>
        )}
      </section>

      {seller.phone ? (
        <p className="mt-8 inline-flex items-center gap-2 text-[13px] text-[var(--tg-muted)]">
          <Phone size={14} aria-hidden />
          <a href={`tel:${seller.phone}`} className="hover:text-[var(--tg-ink)]">
            {seller.phone}
          </a>
        </p>
      ) : null}
    </article>
  );
}
