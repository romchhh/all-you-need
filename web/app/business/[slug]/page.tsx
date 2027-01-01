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
import { BusinessCover } from '@/components/BusinessCover';
import { RevealPhone } from '@/components/RevealPhone';
import { UserAvatar } from '@/components/UserAvatar';
import { getLocale, type Lang } from '@/lib/i18n';
import { getBusinessById } from '@/lib/home';
import { listBusinessVitrine } from '@/lib/listings';
import { absoluteUrl, pageMetadata } from '@/lib/seo';
import { formatMemberSinceMonth } from '@/lib/member-since';
import { BusinessShareButton } from '@/components/BusinessShareButton';
import { BusinessVitrine } from '@/components/BusinessVitrine';
import { businessHref, parseBusinessParam, sellerHref } from '@/lib/urls';
import { formatWorkingHoursForDisplay } from '@/lib/working-hours';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { reviewsCountLabel } from '@/lib/catalog-filters';
import { prisma } from '@/lib/prisma';
import { parsePortfolioItems } from '@/lib/business-settings';
import { toPublicUrl } from '@/lib/media';
import { listPublicReviews } from '@/lib/reviews';
import { trackBusinessProfileView } from '@/lib/business-stats';
import { requireSessionUserId } from '@/lib/session-user';
import { BusinessReviewsSection } from '@/components/BusinessReviewsSection';
import { BusinessFollowButton } from '@/components/BusinessFollowButton';
import { hydrateFavoriteFlags } from '@/lib/hydrate-favorites';
import { ContactTrackLink } from '@/components/ContactTrackLink';
import { formatSubcategoryLabel } from '@/lib/listing-labels';
import { resolveLocaleKeySafe } from '@/lib/urls';
import {
  getBusinessDirectionLabel,
  getBusinessSphereLabel,
  isValidBusinessSphere,
  parseBusinessDirections,
} from '@/lib/business-spheres';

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

  const viewerIdEarly = await requireSessionUserId();
  const business = await getBusinessById(id, lang, viewerIdEarly);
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

  const listings = await hydrateFavoriteFlags(
    await listBusinessVitrine(business.userId, business.linkedListingIds, lang),
  );

  const portfolio = parsePortfolioItems(business.portfolioImages)
    .map((item) => ({ ...item, url: toPublicUrl(item.url) || item.url }))
    .filter((item) => item.url);

  void trackBusinessProfileView(business.id);

  const viewerId = viewerIdEarly;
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
          <BusinessCover
            src={business.coverUrl}
            className="h-full w-full object-cover"
            fallbackClassName="h-full w-full bg-gradient-to-br from-[var(--tg-olive)] via-[var(--tg-header)] to-[var(--tg-lime)]/35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--tg-header)] via-[var(--tg-header)]/70 to-black/25" />
        </div>

        <div className="tg-container relative flex min-h-[220px] flex-col justify-end pb-7 pt-6 sm:min-h-[280px] sm:pb-9 sm:pt-8 lg:min-h-[320px]">
          {isOwnProfile &&
          (business.moderationStatus === 'pending' ||
            business.moderationStatus === 'rejected' ||
            !(business.isPublished && business.subscriptionStatus !== 'draft')) ? (
            <p className="mb-3 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
              {business.moderationStatus === 'pending'
                ? uk
                  ? 'Профіль на модерації. Покупці побачать його після схвалення.'
                  : 'Профиль на модерации. Покупатели увидят его после одобрения.'
                : business.moderationStatus === 'rejected'
                  ? uk
                    ? `Профіль відхилено${business.rejectionReason ? `: ${business.rejectionReason}` : ''}. Виправте дані і надішліть знову.`
                    : `Профиль отклонён${business.rejectionReason ? `: ${business.rejectionReason}` : ''}. Исправьте данные и отправьте снова.`
                  : uk
                    ? 'Профіль зараз прихований. Його бачите лише ви.'
                    : 'Профиль сейчас скрыт. Его видите только вы.'}
            </p>
          ) : null}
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
                  {business.reviewsCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-white">
                      <Star
                        size={15}
                        className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                        aria-hidden
                      />
                      <span className="font-semibold">{business.rating.toFixed(1)}</span>
                      <span className="text-white/55">
                        ({business.reviewsCount} {reviewsCountLabel(business.reviewsCount, lang)})
                      </span>
                    </span>
                  ) : (
                    <span className="text-white/55">
                      {lang === 'uk' ? 'Поки немає відгуків' : 'Пока нет отзывов'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <BusinessShareButton
                url={absoluteUrl(withLang(canonical, lang))}
                title={business.name}
                lang={lang}
              />
              <BusinessFollowButton
                businessId={business.id}
                lang={lang}
                signedIn={viewerId != null}
                initialCount={business.followersCount}
                isOwner={isOwnProfile}
              />
            {business.phone ? (
              <RevealPhone
                phone={business.phone}
                lang={lang}
                className="shrink-0 text-[15px]"
                trackEntityType="business_profile"
                trackEntityId={business.id}
              />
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
      </div>

      <div className="tg-container mt-5 sm:mt-7 lg:mt-8">
        {/* Desktop: description + contacts side by side; mobile: stacked */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.85fr)] lg:gap-6 lg:items-start">
          <section className="min-w-0">
            <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
              {t.description}
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-[16px] leading-relaxed text-[var(--tg-ink)] sm:text-[17px]">
              {description || '—'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(() => {
                const localeKey = resolveLocaleKeySafe(business.category);
                const categoryLabel = isValidBusinessSphere(business.category)
                  ? getBusinessSphereLabel(business.category, lang)
                  : localeKey
                    ? t.categories[localeKey]
                    : getBusinessSphereLabel(business.category, lang);
                const directionLabels = parseBusinessDirections(business.subcategory).map((id) =>
                  getBusinessDirectionLabel(id, lang),
                );
                const subLabel =
                  directionLabels.length > 0
                    ? null
                    : formatSubcategoryLabel(business.subcategory, lang);
                const areaLabel =
                  business.serviceArea === 'all_germany'
                    ? uk
                      ? 'Вся Німеччина'
                      : 'Вся Германия'
                    : business.serviceArea === 'city_radius'
                      ? uk
                        ? `Місто + ${business.serviceRadiusKm || 25} км`
                        : `Город + ${business.serviceRadiusKm || 25} км`
                      : uk
                        ? 'Лише місто'
                        : 'Только город';
                return (
                  <>
                    {categoryLabel ? (
                      <span className="tg-chip">{categoryLabel}</span>
                    ) : null}
                    {directionLabels.map((label) => (
                      <span
                        key={label}
                        className="tg-chip"
                      >
                        {label}
                      </span>
                    ))}
                    {subLabel ? (
                      <span className="tg-chip">{subLabel}</span>
                    ) : null}
                    <span className="tg-chip tg-chip-on">{areaLabel}</span>
                  </>
                );
              })()}
            </div>

            {(business.address || workingHoursText || showOwner || business.createdAt) && (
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
                {business.createdAt ? (
                  <div className="text-[14px] text-[var(--tg-muted)] sm:col-span-2">
                    {t.memberSince} {formatMemberSinceMonth(new Date(business.createdAt), lang)}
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
            <aside className="h-fit min-w-0 lg:border-l lg:border-[var(--tg-border)] lg:pl-6">
              <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
                {uk ? 'Контакти' : 'Контакты'}
              </h2>
              <ul className="mt-3 divide-y divide-[var(--tg-border)]">
                {business.phone ? (
                  <li>
                    <RevealPhone
                      phone={business.phone}
                      lang={lang}
                      variant="row"
                      trackEntityType="business_profile"
                      trackEntityId={business.id}
                    />
                  </li>
                ) : null}
                {contacts.map((row) => {
                  const Icon = row.icon;
                  return (
                    <li key={row.key}>
                      <ContactTrackLink
                        href={row.href}
                        entityType="business_profile"
                        entityId={business.id}
                        external={row.external}
                        className="flex items-center gap-3 py-3 text-[15px] text-[var(--tg-ink)] hover:text-[var(--tg-olive)]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--tg-surface)] text-[var(--tg-olive)]">
                          <Icon size={16} aria-hidden />
                        </span>
                        <span className="min-w-0 truncate font-medium">{row.label}</span>
                      </ContactTrackLink>
                    </li>
                  );
                })}
              </ul>
            </aside>
          ) : null}
        </div>

        <section className="mt-8 sm:mt-10">
          <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {uk ? 'Портфоліо' : 'Портфолио'}
          </h2>
          {portfolio.length === 0 ? (
            <p className="mt-3 text-[15px] text-[var(--tg-muted)]">
              {uk ? 'Портфоліо поки порожнє.' : 'Портфолио пока пустое.'}
            </p>
          ) : (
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
          )}
        </section>

        <section className="mt-8 sm:mt-10">
          <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {t.businessListings}
            {listings.length > 0 ? (
              <span className="ml-2 text-[16px] font-medium text-[var(--tg-muted)]">
                {listings.length}
              </span>
            ) : null}
          </h2>
          <BusinessVitrine listings={listings} lang={lang} emptyLabel={t.noListings} />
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
