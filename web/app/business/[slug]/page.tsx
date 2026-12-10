import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Globe, Instagram, MapPin, Phone, Star, User } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { getLocale, type Lang } from '@/lib/i18n';
import { getBusinessById } from '@/lib/home';
import { listBusinessVitrine } from '@/lib/listings';
import { pageMetadata } from '@/lib/seo';
import { businessHref, parseBusinessParam, sellerHref } from '@/lib/urls';
import { formatWorkingHoursForDisplay } from '@/lib/working-hours';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { prisma } from '@/lib/prisma';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const id = parseBusinessParam(p?.slug || '');
  if (!id) {
    return pageMetadata({
      title: 'Business',
      description: 'TradeGround business profile',
      path: '/businesses',
      lang,
    });
  }
  const business = await getBusinessById(id, lang);
  if (!business) {
    return pageMetadata({
      title: 'Business',
      description: 'TradeGround business profile',
      path: '/businesses',
      lang,
    });
  }
  return pageMetadata({
    title: business.name,
    description: business.description || business.fullDescription.slice(0, 160),
    path: `/business/${p?.slug}`,
    lang,
  });
}

export default async function BusinessPage({ params, searchParams }: PageProps) {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const id = parseBusinessParam(p?.slug || '');
  if (!id) notFound();

  const business = await getBusinessById(id, lang);
  if (!business) notFound();

  const canonical = businessHref(business.id, business.name);
  if ((p?.slug || '') !== canonical.replace(/^\/business\//, '')) {
    redirect(withLang(canonical, lang));
  }

  const owner = await prisma.user.findUnique({
    where: { id: business.userId },
    select: { id: true, name: true, firstName: true, lastName: true, username: true },
  });
  const ownerName =
    owner?.name?.trim() ||
    [owner?.firstName, owner?.lastName].filter(Boolean).join(' ').trim() ||
    (owner?.username ? `@${owner.username}` : null);
  const ownerHref =
    owner && ownerName ? withLang(sellerHref(owner.id, ownerName), lang) : null;

  const listings = await listBusinessVitrine(
    business.userId,
    business.linkedListingIds,
    lang,
  );

  const telegramHref = business.telegram
    ? business.telegram.startsWith('http')
      ? business.telegram
      : `https://t.me/${business.telegram.replace(/^@/, '')}`
    : null;
  const instagramHref = business.instagram
    ? business.instagram.startsWith('http')
      ? business.instagram
      : `https://instagram.com/${business.instagram.replace(/^@/, '')}`
    : null;
  const websiteHref = business.website
    ? business.website.startsWith('http')
      ? business.website
      : `https://${business.website}`
    : null;
  const workingHoursText = formatWorkingHoursForDisplay(business.workingHours, lang);

  return (
    <article className="tg-container py-8 sm:py-12">
      <p className="text-[13px] text-[var(--tg-muted)]">
        <Link href={withLang('/businesses', lang)} className="hover:text-[var(--tg-ink)]">
          {t.allBusinesses}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-[var(--tg-ink)]">{business.name}</span>
      </p>

      <div className="mt-5 overflow-hidden rounded-[24px]">
        {business.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={business.coverUrl}
            alt=""
            className="h-[200px] w-full object-cover sm:h-[280px]"
          />
        ) : (
          <div className="h-[200px] w-full bg-gradient-to-br from-[var(--tg-olive)] to-[var(--tg-lime)] sm:h-[280px]" />
        )}
      </div>

      <div className="relative -mt-8 flex items-end gap-4 px-1 sm:-mt-10">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--tg-header)] text-[16px] font-semibold text-[var(--tg-lime)] ring-[4px] ring-white sm:h-20 sm:w-20 sm:text-[18px]">
          {business.initials}
        </span>
        <div className="pb-1">
          <h1 className="text-[24px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {business.name}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--tg-muted)]">
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} aria-hidden />
              {business.city}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--tg-ink)]">
              <Star size={14} className="fill-[var(--tg-star)] text-[var(--tg-star)]" aria-hidden />
              <span className="font-medium">{business.rating.toFixed(1)}</span>
              <span className="text-[var(--tg-muted)]">
                ({business.reviewsCount} {t.reviews})
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
        <section>
          <h2 className="text-[16px] font-semibold text-[var(--tg-ink)]">{t.description}</h2>
          <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-[#4b5563]">
            {business.fullDescription || '—'}
          </p>
          {ownerHref && ownerName ? (
            <Link
              href={ownerHref}
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--tg-border)] bg-white px-4 py-2 text-[13px] font-medium text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
            >
              <User size={14} aria-hidden />
              {t.seller}: {ownerName}
            </Link>
          ) : null}
        </section>

        <aside className="h-fit rounded-[20px] border border-[var(--tg-border)] bg-white p-5">
          <h2 className="text-[14px] font-semibold uppercase tracking-[0.06em] text-[var(--tg-muted)]">
            {lang === 'uk' ? 'Контакти' : 'Контакты'}
          </h2>
          <ul className="mt-4 space-y-3 text-[14px] text-[var(--tg-ink)]">
            {business.address ? (
              <li className="flex gap-2">
                <MapPin size={16} className="mt-0.5 shrink-0 text-[var(--tg-muted)]" aria-hidden />
                <span>{business.address}</span>
              </li>
            ) : null}
            {business.phone ? (
              <li>
                <a href={`tel:${business.phone}`} className="inline-flex items-center gap-2 hover:underline">
                  <Phone size={16} className="text-[var(--tg-muted)]" aria-hidden />
                  {business.phone}
                </a>
              </li>
            ) : null}
            {telegramHref ? (
              <li>
                <a href={telegramHref} target="_blank" rel="noreferrer" className="hover:underline">
                  Telegram
                </a>
              </li>
            ) : null}
            {instagramHref ? (
              <li>
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 hover:underline"
                >
                  <Instagram size={16} className="text-[var(--tg-muted)]" aria-hidden />
                  Instagram
                </a>
              </li>
            ) : null}
            {websiteHref ? (
              <li>
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 hover:underline"
                >
                  <Globe size={16} className="text-[var(--tg-muted)]" aria-hidden />
                  Website
                </a>
              </li>
            ) : null}
            {workingHoursText ? (
              <li>
                <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--tg-muted)]">
                  {lang === 'uk' ? 'Години роботи' : 'Часы работы'}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--tg-ink)]">
                  {workingHoursText}
                </p>
              </li>
            ) : null}
          </ul>
        </aside>
      </div>

      <section className="mt-10 sm:mt-12">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[var(--tg-ink)] sm:text-[18px]">
            {t.businessListings}
          </h2>
          {listings.length > 0 ? (
            <span className="text-[13px] text-[var(--tg-muted)]">{listings.length}</span>
          ) : null}
        </div>
        {listings.length === 0 ? (
          <p className="mt-4 text-[14px] text-[var(--tg-muted)]">{t.noListings}</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {listings.map((card) => (
              <ProductCard key={card.id} card={card} />
            ))}
          </div>
        )}
      </section>
    </article>
  );
}
