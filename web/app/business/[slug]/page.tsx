import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  Clock,
  Globe,
  Instagram,
  MapPin,
  Phone,
  Send,
  Star,
  User,
} from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { RevealPhone } from '@/components/RevealPhone';
import { UserAvatar } from '@/components/UserAvatar';
import { getLocale, type Lang } from '@/lib/i18n';
import { getBusinessById } from '@/lib/home';
import { listBusinessVitrine } from '@/lib/listings';
import { pageMetadata } from '@/lib/seo';
import { businessHref, parseBusinessParam, sellerHref } from '@/lib/urls';
import { formatWorkingHoursForDisplay } from '@/lib/working-hours';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { prisma } from '@/lib/prisma';
import { parsePortfolioItems } from '@/lib/business-settings';
import { toPublicUrl } from '@/lib/media';
import { listPublicReviews } from '@/lib/reviews';
import { trackBusinessProfileView } from '@/lib/business-stats';
import { requireSessionUserId } from '@/lib/session-user';
import { BusinessReviewsSection } from '@/components/BusinessReviewsSection';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

function websiteLabel(raw: string): string {
  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    return url.hostname.replace(/^www\./, '');
  } catch {
    return raw.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }
}

function isPlaceholderWebsite(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const host = websiteLabel(raw).toLowerCase();
  return (
    host.includes('localhost') ||
    host.endsWith('.local') ||
    host.includes('example.com') ||
    host.includes('seed.tradeground')
  );
}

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
  const uk = lang === 'uk';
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
  const showOwner =
    !!owner &&
    !!ownerName &&
    ownerName.trim().toLowerCase() !== business.name.trim().toLowerCase();
  const ownerHref = showOwner ? withLang(sellerHref(owner!.id, ownerName!), lang) : null;

  const listings = await listBusinessVitrine(
    business.userId,
    business.linkedListingIds,
    lang,
  );

  const portfolio = parsePortfolioItems(business.portfolioImages)
    .map((item) => ({ ...item, url: toPublicUrl(item.url) || item.url }))
    .filter((item) => item.url);

  void trackBusinessProfileView(business.id);

  const viewerId = await requireSessionUserId();
  const reviews = await listPublicReviews(business.userId, 30);
  const existingReview =
    viewerId != null
      ? await prisma.review.findFirst({
          where: { userId: viewerId, targetId: business.userId },
          select: { id: true },
        })
      : null;
  const viewerHasReviewed = Boolean(existingReview);
  const isOwnProfile = viewerId != null && viewerId === business.userId;

  const telegramHref = business.telegram
    ? business.telegram.startsWith('http')
      ? business.telegram
      : `https://t.me/${business.telegram.replace(/^@/, '')}`
    : null;
  const telegramLabel = business.telegram
    ? business.telegram.startsWith('http')
      ? 'Telegram'
      : `@${business.telegram.replace(/^@/, '')}`
    : null;
  const instagramHref = business.instagram
    ? business.instagram.startsWith('http')
      ? business.instagram
      : `https://instagram.com/${business.instagram.replace(/^@/, '')}`
    : null;
  const showWebsite = !!business.website && !isPlaceholderWebsite(business.website);
  const websiteHref = showWebsite
    ? business.website!.startsWith('http')
      ? business.website!
      : `https://${business.website}`
    : null;
  const workingHoursText = formatWorkingHoursForDisplay(business.workingHours, lang);
  const description = (business.fullDescription || business.description || '').trim();

  type ContactRow = {
    key: string;
    href: string;
    icon: typeof Phone;
    label: string;
    external?: boolean;
  };

  const contacts: ContactRow[] = [];
  if (telegramHref) {
    contacts.push({
      key: 'telegram',
      href: telegramHref,
      icon: Send,
      label: telegramLabel || 'Telegram',
      external: true,
    });
  }
  if (instagramHref) {
    contacts.push({
      key: 'instagram',
      href: instagramHref,
      icon: Instagram,
      label: 'Instagram',
      external: true,
    });
  }
  if (websiteHref && business.website) {
    contacts.push({
      key: 'website',
      href: websiteHref,
      icon: Globe,
      label: websiteLabel(business.website),
      external: true,
    });
  }

  const primaryCta = business.phone
    ? null
    : contacts[0] || null;

  return (
    <article className="pb-12 sm:pb-16">
      {/* Cover photo hero */}
      <div className="relative overflow-hidden bg-[var(--tg-header)] text-white">
        <div className="absolute inset-0">
          {business.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.coverUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[var(--tg-olive)] via-[var(--tg-header)] to-[var(--tg-lime)]/35" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--tg-header)] via-[var(--tg-header)]/70 to-black/25" />
        </div>

        <div className="tg-container relative flex min-h-[220px] flex-col justify-end pb-7 pt-6 sm:min-h-[280px] sm:pb-9 sm:pt-8 lg:min-h-[320px]">
          <p className="text-[14px] text-white/65">
            <Link href={withLang('/businesses', lang)} className="hover:text-white">
              {t.allBusinesses}
            </Link>
            <span className="mx-2 text-white/35">/</span>
            <span className="text-white/90">{business.name}</span>
          </p>

          <div className="mt-8 flex flex-col gap-5 sm:mt-10 sm:flex-row sm:items-end sm:justify-between lg:mt-14">
            <div className="flex min-w-0 items-end gap-4">
              <UserAvatar
                src={business.logoUrl}
                name={business.name}
                className="h-16 w-16 shrink-0 rounded-[20px] bg-white text-[var(--tg-header)] shadow-[0_10px_30px_rgba(0,0,0,0.28)] sm:h-[4.75rem] sm:w-[4.75rem] sm:rounded-[24px]"
                textClassName="text-[18px] sm:text-[20px]"
              />
              <div className="min-w-0 pb-0.5">
                <h1 className="text-[28px] font-bold leading-tight tracking-tight sm:text-[40px]">
                  {business.name}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-white/75 sm:text-[15px]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={15} className="text-[var(--tg-lime)]" aria-hidden />
                    {business.city}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-white">
                    <Star
                      size={15}
                      className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                      aria-hidden
                    />
                    <span className="font-semibold">{business.rating.toFixed(1)}</span>
                    <span className="text-white/55">
                      ({business.reviewsCount} {t.reviews})
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {business.phone ? (
              <RevealPhone phone={business.phone} lang={lang} className="shrink-0 text-[15px]" />
            ) : primaryCta ? (
              <a
                href={primaryCta.href}
                {...(primaryCta.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                className="tg-btn-lime inline-flex h-11 shrink-0 items-center justify-center gap-2 px-5 text-[15px]"
              >
                <primaryCta.icon size={16} className="text-[var(--tg-ink)]" aria-hidden />
                <span className="text-[var(--tg-ink)]">{primaryCta.label}</span>
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <div className="tg-container mt-5 sm:mt-7 lg:mt-8">
        {/* Desktop: description + contacts side by side; mobile: stacked */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.85fr)] lg:gap-6 lg:items-start">
          <section className="rounded-[22px] border border-[var(--tg-border)] bg-white p-5 sm:p-6 lg:p-7">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-[var(--tg-muted)]">
              {t.description}
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-[16px] leading-relaxed text-[var(--tg-ink)] sm:text-[17px]">
              {description || '—'}
            </p>

            {(business.address || workingHoursText || showOwner) && (
              <div className="mt-5 grid gap-3 border-t border-[var(--tg-border)] pt-5 sm:grid-cols-2">
                {business.address ? (
                  <div className="flex gap-2.5 text-[14px] text-[var(--tg-ink)] sm:text-[15px]">
                    <MapPin size={16} className="mt-0.5 shrink-0 text-[var(--tg-olive)]" aria-hidden />
                    <span>{business.address}</span>
                  </div>
                ) : null}
                {workingHoursText ? (
                  <div className="flex gap-2.5 text-[14px] text-[var(--tg-ink)] sm:text-[15px]">
                    <Clock size={16} className="mt-0.5 shrink-0 text-[var(--tg-olive)]" aria-hidden />
                    <span className="whitespace-pre-wrap">{workingHoursText}</span>
                  </div>
                ) : null}
                {ownerHref && ownerName ? (
                  <div className="sm:col-span-2">
                    <Link
                      href={ownerHref}
                      className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--tg-olive)]"
                    >
                      <User size={15} aria-hidden />
                      {t.seller}: {ownerName}
                    </Link>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {business.phone || contacts.length > 0 ? (
            <aside className="h-fit rounded-[22px] border border-[var(--tg-border)] bg-white p-5 sm:p-6">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-[var(--tg-muted)]">
                {uk ? 'Контакти' : 'Контакты'}
              </h2>
              <ul className="mt-3 divide-y divide-[var(--tg-border)]">
                {business.phone ? (
                  <li>
                    <RevealPhone phone={business.phone} lang={lang} variant="row" />
                  </li>
                ) : null}
                {contacts.map((row) => {
                  const Icon = row.icon;
                  return (
                    <li key={row.key}>
                      <a
                        href={row.href}
                        {...(row.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                        className="flex items-center gap-3 py-3 text-[15px] text-[var(--tg-ink)] hover:text-[var(--tg-olive)]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-olive)]">
                          <Icon size={16} aria-hidden />
                        </span>
                        <span className="min-w-0 truncate font-medium">{row.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </aside>
          ) : null}
        </div>

        {portfolio.length > 0 ? (
          <section className="mt-8 sm:mt-10">
            <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
              {uk ? 'Портфоліо' : 'Портфолио'}
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {portfolio.map((item, idx) => (
                <figure key={`${item.url}-${idx}`} className="overflow-hidden rounded-[18px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={item.description || ''}
                    className="aspect-square w-full object-cover"
                  />
                  {item.description ? (
                    <figcaption className="mt-1.5 text-[12px] text-[var(--tg-muted)]">
                      {item.description}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-8 sm:mt-10">
          <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
            {t.businessListings}
            {listings.length > 0 ? (
              <span className="ml-2 text-[16px] font-medium text-[var(--tg-muted)]">
                {listings.length}
              </span>
            ) : null}
          </h2>

          {listings.length === 0 ? (
            <p className="mt-3 text-[15px] text-[var(--tg-muted)]">{t.noListings}</p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {listings.map((card) => (
                <ProductCard key={card.id} card={card} />
              ))}
            </div>
          )}
        </section>

        <BusinessReviewsSection
          lang={lang}
          targetUserId={business.userId}
          initialReviews={reviews}
          viewerHasReviewed={viewerHasReviewed}
          isLoggedIn={viewerId != null}
          isOwnProfile={isOwnProfile}
          businessName={business.name}
        />
      </div>
    </article>
  );
}
