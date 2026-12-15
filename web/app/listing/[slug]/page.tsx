import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Building2, ChevronRight, Clock3, Eye, Heart, MapPin, Star } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { ListingActions } from '@/components/ListingActions';
import { ListingGallery } from '@/components/ListingGallery';
import { ListingStrip } from '@/components/ListingStrip';
import { ListingViewTracker } from '@/components/ListingViewTracker';
import { RevealPhone } from '@/components/RevealPhone';
import { UserAvatar } from '@/components/UserAvatar';
import { auth } from '@/auth';
import { descriptionWithLinks } from '@/lib/description-links';
import { isFavorited } from '@/lib/favorites';
import { getLocale, type Lang } from '@/lib/i18n';
import {
  getListingDetail,
  listSellerOtherListings,
  listSimilarForListing,
} from '@/lib/listings';
import { formatConditionLabel, formatSubcategoryLabel } from '@/lib/listing-labels';
import { withLang } from '@/lib/locale-path';
import { formatOnPlatform } from '@/lib/member-since';
import { getRequestLang } from '@/lib/request-lang';
import {
  absoluteUrl,
  breadcrumbJsonLd,
  listingJsonLd,
  pageMetadata,
} from '@/lib/seo';
import { categoryHref, listingHref, parseListingParam, resolveLocaleKeySafe } from '@/lib/urls';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

function telegramContactHref(seller: {
  username: string | null;
  telegram: string | null;
}): string | null {
  if (seller.telegram) {
    const handle = seller.telegram.replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '');
    if (handle) return `https://t.me/${handle}`;
  }
  if (seller.username) return `https://t.me/${seller.username}`;
  return null;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const id = parseListingParam(p?.slug || '');
  const listing = id != null ? await getListingDetail(id, lang) : null;
  if (!listing) {
    return pageMetadata({
      title: lang === 'uk' ? 'Оголошення не знайдено' : 'Объявление не найдено',
      description: lang === 'uk' ? 'Оголошення недоступне' : 'Объявление недоступно',
      path: `/listing/${p?.slug || ''}`,
      noIndex: true,
      lang,
    });
  }
  const path = listingHref(listing.id, listing.title);
  const description =
    listing.description.replace(/\s+/g, ' ').trim().slice(0, 160) ||
    `${listing.title} — ${listing.priceLabel}, ${listing.city}`;
  return pageMetadata({
    title: `${listing.title} — ${listing.priceLabel}`,
    description,
    path,
    image: listing.images[0] || null,
    lang,
  });
}

export default async function ListingPage({ params, searchParams }: PageProps) {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const raw = p?.slug || '';
  const id = parseListingParam(raw);
  const listing = id != null ? await getListingDetail(id, lang) : null;
  const session = await auth();
  const sessionUserId = Number(session?.user?.id) || 0;
  const isOwner = !!listing && sessionUserId > 0 && sessionUserId === listing.seller.userId;

  if (!listing) notFound();

  const canonical = listingHref(listing.id, listing.title);
  const qs = new URLSearchParams();
  if (sp?.city) qs.set('city', sp.city);
  const query = qs.toString();
  if (raw !== canonical.replace(/^\/listing\//, '')) {
    const target = withLang(canonical, lang);
    redirect(`${target}${query ? `?${query}` : ''}`);
  }

  const categoryPath = categoryHref(listing.category);
  const localeKey = resolveLocaleKeySafe(listing.category);
  const categoryLabel = localeKey ? t.categories[localeKey] : listing.category;
  const conditionLabel = formatConditionLabel(listing.condition, lang);
  const subcategoryLabel = formatSubcategoryLabel(listing.subcategory, lang);
  const sellerProfileHref = withLang(listing.seller.href, lang);
  const telegramContact = telegramContactHref(listing.seller);
  const onPlatform = formatOnPlatform(listing.seller.memberSince, lang);
  const sharePath = withLang(canonical, lang);
  const shareUrl = absoluteUrl(sharePath);

  const [similar, sellerOthers, favorited] = await Promise.all([
    listSimilarForListing(listing, lang, 12),
    listSellerOtherListings(listing.seller.userId, listing.id, lang, 12),
    sessionUserId > 0 ? isFavorited(sessionUserId, listing.id) : Promise.resolve(false),
  ]);

  return (
    <div className="tg-container max-w-full overflow-x-hidden py-6 sm:py-10">
      <ListingViewTracker listingId={listing.id} />
      <JsonLd
        data={[
          listingJsonLd(listing),
          breadcrumbJsonLd([
            { name: 'TradeGround', path: '/' },
            { name: categoryLabel, path: categoryPath },
            { name: listing.title, path: canonical },
          ]),
        ]}
      />

      <div className="mb-4 flex min-w-0 items-center gap-2 text-[13px] text-[#9ca3af]">
        <Link href={withLang('/', lang)} className="shrink-0 hover:text-[var(--tg-ink)]">
          TradeGround
        </Link>
        <ChevronRight size={14} className="shrink-0" />
        <Link
          href={withLang(categoryPath, lang)}
          className="min-w-0 truncate hover:text-[var(--tg-ink)]"
        >
          {categoryLabel}
        </Link>
        <ChevronRight size={14} className="shrink-0" />
        <span className="min-w-0 truncate text-[var(--tg-ink)]">{listing.title}</span>
      </div>

      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="min-w-0 max-w-full">
          <ListingGallery
            images={listing.images}
            title={listing.title}
            listingId={listing.id}
            description={listing.description}
            category={listing.category}
            subcategory={listing.subcategory}
          />
        </div>

        <div className="min-w-0 max-w-full">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {listing.previousPriceLabel ? (
                <p className="text-[15px] text-[var(--tg-muted)] line-through">
                  {listing.previousPriceLabel}
                </p>
              ) : null}
              <p className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
                {listing.priceLabel}
              </p>
            </div>
            <ListingActions
              listingId={listing.id}
              shareUrl={shareUrl}
              shareTitle={listing.title}
              shareText={`${listing.title} — ${listing.priceLabel}`}
              initialFavorited={favorited}
              lang={lang}
              favoritesLabel={t.favorites}
              shareLabel={t.share}
              copyLabel={t.copyLink}
              copiedLabel={t.linkCopied}
              telegramLabel={t.shareTelegram}
            />
          </div>

          <h1 className="mt-2 text-[22px] font-bold leading-snug text-[var(--tg-ink)] sm:text-[24px]">
            {listing.title}
          </h1>

          {conditionLabel ? (
            <span className="mt-3 inline-flex rounded-full bg-[var(--tg-surface)] px-3 py-1 text-[12px] font-semibold text-[var(--tg-olive)]">
              {conditionLabel}
            </span>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-3 text-[13px] text-[var(--tg-muted)]">
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} />
              {listing.location || listing.city}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock3 size={14} />
              {listing.timeAgo}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye size={14} />
              {listing.views} {t.views}
            </span>
            {listing.favoritesCount > 0 ? (
              <span className="inline-flex items-center gap-1">
                <Heart size={14} />
                {listing.favoritesCount} {t.favoritesCount}
              </span>
            ) : null}
          </div>
          {listing.publishedLabel ? (
            <p className="mt-2 text-[12px] text-[var(--tg-muted)]">
              {t.publishedOn} {listing.publishedLabel}
            </p>
          ) : null}

          <Link
            href={sellerProfileHref}
            className="mt-6 block rounded-2xl border border-[var(--tg-border)] p-4 transition-colors hover:border-[var(--tg-olive)]/40 hover:bg-[var(--tg-surface)]"
          >
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[#9ca3af]">
              {listing.seller.kind === 'business' ? t.businessSeller : t.seller}
            </p>
            <div className="mt-2 flex items-center gap-3">
              {listing.seller.avatar || listing.seller.kind === 'user' ? (
                <UserAvatar
                  src={listing.seller.avatar}
                  name={listing.seller.name}
                  className="h-11 w-11 shrink-0 rounded-full bg-[var(--tg-header)] text-white"
                  textClassName="text-sm"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-white">
                  <Building2 size={18} aria-hidden />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-[var(--tg-ink)]">
                  {listing.seller.name}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--tg-muted)]">
                  {listing.seller.subtitle ? <span>{listing.seller.subtitle}</span> : null}
                  {listing.seller.rating != null ? (
                    <span className="inline-flex items-center gap-1 text-[var(--tg-ink)]">
                      <Star
                        size={12}
                        className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                        aria-hidden
                      />
                      {listing.seller.rating.toFixed(1)}
                      {listing.seller.reviewsCount != null ? (
                        <span className="text-[var(--tg-muted)]">
                          ({listing.seller.reviewsCount})
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </div>
                {onPlatform ? (
                  <p className="mt-1 text-[12px] text-[var(--tg-muted)]">{onPlatform}</p>
                ) : null}
              </div>
              <span className="shrink-0 text-[12px] font-medium text-[var(--tg-olive)]">
                {t.openProfile}
              </span>
            </div>
          </Link>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {isOwner ? (
              <Link
                href={withLang(`/sell/${listing.id}`, lang)}
                className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--tg-header)] px-5 py-3.5 text-[14px] font-semibold text-white"
              >
                {t.editListing}
              </Link>
            ) : listing.seller.phone ? (
              <RevealPhone
                phone={listing.seller.phone}
                lang={lang}
                className="flex-1 justify-center py-3.5 text-[14px]"
              />
            ) : telegramContact ? (
              <a
                href={telegramContact}
                target="_blank"
                rel="noreferrer"
                className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--tg-lime)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)]"
              >
                {t.contactSeller}
              </a>
            ) : (
              <Link
                href={sellerProfileHref}
                className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--tg-lime)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)]"
              >
                {t.openProfile}
              </Link>
            )}
          </div>

          <div className="mt-8">
            <h2 className="text-[15px] font-semibold text-[var(--tg-ink)]">{t.description}</h2>
            <p className="mt-2 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[#4b5563] [overflow-wrap:anywhere]">
              {descriptionWithLinks(listing.description)}
            </p>
          </div>

          {subcategoryLabel ? (
            <div className="mt-6 rounded-2xl bg-[#f7f8f4] px-4 py-3 text-[13px]">
              <p className="text-[11px] text-[#9ca3af]">{t.subcategory}</p>
              <p className="mt-1 font-medium text-[var(--tg-ink)]">{subcategoryLabel}</p>
            </div>
          ) : null}

          <Link
            href={withLang(categoryPath, lang)}
            className="mt-4 inline-flex text-[13px] font-medium text-[var(--tg-olive)] hover:underline"
          >
            {t.viewAll}: {categoryLabel}
          </Link>
        </div>
      </div>

      <div className="min-w-0 max-w-full">
        <ListingStrip title={t.similarListings} cards={similar} lang={lang} />
        <ListingStrip
          title={t.sellerOtherListings}
          cards={sellerOthers}
          lang={lang}
          seeAllHref={listing.seller.href}
          seeAllLabel={t.viewAll}
        />
      </div>
    </div>
  );
}
