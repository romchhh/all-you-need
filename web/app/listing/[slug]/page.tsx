import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Building2, ChevronRight, Clock3, Eye, Heart, MapPin, Star } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { ListingActions } from '@/components/ListingActions';
import { ListingContactBar } from '@/components/ListingContactBar';
import { ListingOwnerShare } from '@/components/ListingOwnerShare';
import { ListingGallery } from '@/components/ListingGallery';
import { ListingStrip } from '@/components/ListingStrip';
import { ListingViewTracker } from '@/components/ListingViewTracker';
import { UserAvatar } from '@/components/UserAvatar';
import { formatListingStatus, formatPromotionLabel, isPubliclyVisible } from '@/lib/listing-status';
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
import { hydrateFavoriteGroups } from '@/lib/hydrate-favorites';
import {
  absoluteUrl,
  breadcrumbJsonLd,
  listingJsonLd,
  pageMetadata,
} from '@/lib/seo';
import { categoryHref, listingHref, parseListingParam, resolveLocaleKeySafe } from '@/lib/urls';
import { telegramContactHref as buildTelegramContactHref } from '@/lib/seller-contact';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?:
    | Promise<{ lang?: string; city?: string; share?: string }>
    | { lang?: string; city?: string; share?: string };
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const id = parseListingParam(p?.slug || '');
  const listing = id != null ? await getListingDetail(id, lang) : null;
  const session = await auth();
  const sessionUserId = Number(session?.user?.id) || 0;
  const isOwner = !!listing && sessionUserId > 0 && sessionUserId === listing.userId;
  const isPublic = !!listing && isPubliclyVisible(listing);
  if (!listing || (!isPublic && !isOwner)) {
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
    noIndex: !isPublic,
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
  const isOwner = !!listing && sessionUserId > 0 && sessionUserId === listing.userId;
  const isPublic = !!listing && isPubliclyVisible(listing);

  if (!listing || (!isPublic && !isOwner)) notFound();
  const canEditListing = listing.status !== 'pending_moderation' && listing.status !== 'sold';
  const ownerHint =
    listing.status === 'pending_moderation'
      ? lang === 'uk'
        ? 'Редагування після модерації'
        : 'Редактирование после модерации'
      : listing.status === 'sold'
        ? lang === 'uk'
          ? 'Продане оголошення'
          : 'Проданное объявление'
        : undefined;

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
  const telegramContact = buildTelegramContactHref({
    username: listing.contactUsername || listing.seller.username,
    telegram: listing.contactUsername || listing.seller.telegram,
    listingId: listing.id,
    title: listing.title,
    lang,
  });
  const onPlatform = formatOnPlatform(listing.seller.memberSince, lang);
  const sharePath = withLang(canonical, lang);
  const shareUrl = absoluteUrl(sharePath);

  const [similarRaw, sellerOthersRaw, favorited] = await Promise.all([
    listSimilarForListing(listing, lang, 12),
    listSellerOtherListings(listing.seller.userId, listing.id, lang, 12, listing.seller.kind),
    sessionUserId > 0 ? isFavorited(sessionUserId, listing.id) : Promise.resolve(false),
  ]);
  const [similar, sellerOthers] = await hydrateFavoriteGroups([similarRaw, sellerOthersRaw]);

  return (
    <div className="tg-container max-w-full overflow-x-hidden py-5 pb-40 sm:py-8">
      {isPublic ? <ListingViewTracker listingId={listing.id} /> : null}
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

      <div className="mb-5 flex min-w-0 items-center gap-2 text-[13px] text-[var(--tg-muted)]">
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
              <p className="text-[32px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[40px]">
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

          <h1 className="mt-3 text-[26px] font-bold leading-tight tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {listing.title}
          </h1>
          {listing.seller.kind === 'business' || isOwner ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {listing.seller.kind === 'business' ? (
                <span className="inline-flex rounded-full bg-[var(--tg-header)] px-2.5 py-1 text-[11px] font-semibold text-[var(--tg-lime)]">
                  {lang === 'uk' ? 'Бізнес' : 'Бизнес'}
                </span>
              ) : (
                <span className="tg-chip">{lang === 'uk' ? 'Особисте' : 'Личное'}</span>
              )}
            </div>
          ) : null}
          {isOwner && formatPromotionLabel(listing.promotionType, lang, listing.promotionEnds) ? (
            <p className="mt-3 inline-flex rounded-full bg-[var(--tg-lime)] px-3 py-1 text-[12px] font-semibold text-[var(--tg-ink)]">
              {formatPromotionLabel(listing.promotionType, lang, listing.promotionEnds)}
            </p>
          ) : null}

          {!isPublic ? (
            <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
              {lang === 'uk'
                ? `Це оголошення зараз не в каталозі (${formatListingStatus(listing.status, lang)}). Його бачите лише ви.`
                : `Это объявление сейчас не в каталоге (${formatListingStatus(listing.status, lang)}). Его видите только вы.`}
            </p>
          ) : null}

          {conditionLabel ? (
            <span className="tg-chip mt-3">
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
            className="mt-6 block rounded-[22px] bg-[var(--tg-surface)] p-4 transition-colors hover:bg-[var(--tg-lime-soft)]"
          >
            <p className="text-[12px] font-semibold text-[var(--tg-olive)]">
              {listing.seller.kind === 'business' ? t.businessSeller : t.seller}
            </p>
            <div className="mt-2 flex items-start gap-3">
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
                <p className="mt-2 text-[12px] font-medium text-[var(--tg-olive)]">{t.openProfile}</p>
              </div>
            </div>
          </Link>

          <div className="mt-4 hidden flex-col gap-2 sm:flex sm:flex-row">
            <ListingContactBar
              listingId={listing.id}
              phone={isPublic ? listing.seller.phone : null}
              telegramHref={isPublic ? telegramContact : null}
              originalPostUrl={isPublic ? listing.originalPostUrl : null}
              sellerHref={sellerProfileHref}
              lang={lang}
              isOwner={isOwner}
              editHref={withLang(`/sell/${listing.id}`, lang)}
              editLabel={t.editListing}
              canEdit={canEditListing}
              ownerHint={ownerHint}
            />
          </div>
          {isOwner && isPublic ? (
            <ListingOwnerShare listingId={listing.id} lang={lang} initialOpen={sp?.share === '1'} />
          ) : null}

          <div className="mt-8 border-t border-[var(--tg-border)] pt-6">
            <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)]">{t.description}</h2>
            <p className="mt-2 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[#4b5563] [overflow-wrap:anywhere]">
              {descriptionWithLinks(listing.description)}
            </p>
            {listing.originalPostUrl ? (
              <a
                href={listing.originalPostUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex text-[13px] font-semibold text-[var(--tg-olive)] hover:underline"
              >
                {lang === 'uk' ? 'Оригінальне оголошення' : 'Оригинальное объявление'}
              </a>
            ) : null}
          </div>

          {subcategoryLabel ? (
            <div className="mt-6">
              <p className="text-[12px] text-[var(--tg-muted)]">{t.subcategory}</p>
              <p className="mt-1 text-[15px] font-semibold text-[var(--tg-ink)]">{subcategoryLabel}</p>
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
        <ListingStrip
          title={t.similarListings}
          cards={similar}
          lang={lang}
          seeAllHref={categoryPath}
          seeAllLabel={t.viewAll}
          listingId={listing.id}
          kind="similar"
        />
        <ListingStrip
          title={t.sellerOtherListings}
          cards={sellerOthers}
          lang={lang}
          seeAllHref={listing.seller.href}
          seeAllLabel={t.viewAll}
          listingId={listing.id}
          kind="seller"
        />
      </div>

      {isPublic || isOwner ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--tg-border)] bg-white/95 px-[var(--tg-gutter)] py-3 backdrop-blur-md safe-bottom sm:hidden">
          <div className="flex gap-2">
            <ListingContactBar
              listingId={listing.id}
              phone={isPublic ? listing.seller.phone : null}
              telegramHref={isPublic ? telegramContact : null}
              originalPostUrl={isPublic ? listing.originalPostUrl : null}
              sellerHref={sellerProfileHref}
              lang={lang}
              isOwner={isOwner}
              editHref={withLang(`/sell/${listing.id}`, lang)}
              editLabel={t.editListing}
              canEdit={canEditListing}
              ownerHint={ownerHint}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
