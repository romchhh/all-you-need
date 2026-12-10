import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ChevronRight, Clock3, Eye, MapPin } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { getListingDetail } from '@/lib/listings';
import { getLocale, type Lang } from '@/lib/i18n';
import { auth } from '@/auth';
import {
  breadcrumbJsonLd,
  listingJsonLd,
  pageMetadata,
} from '@/lib/seo';
import { formatConditionLabel, formatSubcategoryLabel } from '@/lib/listing-labels';
import { categoryHref, listingHref, parseListingParam, resolveLocaleKeySafe } from '@/lib/urls';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = sp?.lang === 'uk' ? 'uk' : 'ru';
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
  const lang: Lang = sp?.lang === 'uk' ? 'uk' : 'ru';
  const t = getLocale(lang);
  const raw = p?.slug || '';
  const id = parseListingParam(raw);
  const listing = id != null ? await getListingDetail(id, lang) : null;
  const session = await auth();
  const isOwner =
    !!listing && Number(session?.user?.id) > 0 && Number(session?.user?.id) === listing.seller.id;

  if (!listing) notFound();

  const canonical = listingHref(listing.id, listing.title);
  const qs = new URLSearchParams();
  if (sp?.lang) qs.set('lang', sp.lang);
  if (sp?.city) qs.set('city', sp.city);
  const query = qs.toString();
  if (raw !== canonical.replace(/^\/listing\//, '')) {
    redirect(`${canonical}${query ? `?${query}` : ''}`);
  }

  const categoryPath = categoryHref(listing.category);
  const localeKey = resolveLocaleKeySafe(listing.category);
  const categoryLabel = localeKey ? t.categories[localeKey] : listing.category;
  const conditionLabel = formatConditionLabel(listing.condition, lang);
  const subcategoryLabel = formatSubcategoryLabel(listing.subcategory, lang);
  const mainImage = listing.images[0] || null;

  return (
    <div className="tg-container py-6 sm:py-10">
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

      <div className="mb-4 flex items-center gap-2 text-[13px] text-[#9ca3af]">
        <Link href={`/?lang=${lang}`} className="hover:text-[var(--tg-ink)]">
          TradeGround
        </Link>
        <ChevronRight size={14} />
        <Link href={`${categoryPath}?lang=${lang}`} className="hover:text-[var(--tg-ink)]">
          {categoryLabel}
        </Link>
        <ChevronRight size={14} />
        <span className="truncate text-[var(--tg-ink)]">{listing.title}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <div className="overflow-hidden rounded-[24px] bg-[#eceee8]">
            {mainImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mainImage}
                alt={listing.title}
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center bg-[var(--tg-lime-soft)] text-sm font-semibold text-[#3F5331]">
                TradeGround
              </div>
            )}
          </div>
          {listing.images.length > 1 ? (
            <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide">
              {listing.images.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-xl object-cover"
                />
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <p className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {listing.priceLabel}
          </p>
          <h1 className="mt-2 text-[22px] font-bold leading-snug text-[var(--tg-ink)] sm:text-[24px]">
            {listing.title}
          </h1>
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
          </div>

          <div className="mt-6 rounded-2xl border border-[var(--tg-border)] p-4">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[#9ca3af]">
              {t.seller}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-sm font-bold text-white">
                {listing.seller.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={listing.seller.avatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  listing.seller.name.slice(0, 1).toUpperCase()
                )}
              </div>
              <div>
                <p className="text-[15px] font-semibold text-[var(--tg-ink)]">{listing.seller.name}</p>
                {listing.seller.username ? (
                  <p className="text-[12px] text-[var(--tg-muted)]">@{listing.seller.username}</p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {isOwner ? (
              <Link
                href={`/sell/${listing.id}?lang=${lang}`}
                className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--tg-header)] px-5 py-3.5 text-[14px] font-semibold text-white"
              >
                {t.editListing}
              </Link>
            ) : (
              <a
                href={
                  listing.seller.phone
                    ? `tel:${listing.seller.phone}`
                    : listing.seller.username
                      ? `https://t.me/${listing.seller.username}`
                      : '#'
                }
                className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--tg-lime)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)]"
              >
                {t.contactSeller}
              </a>
            )}
          </div>

          <div className="mt-8">
            <h2 className="text-[15px] font-semibold text-[var(--tg-ink)]">{t.description}</h2>
            <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-[#4b5563]">
              {listing.description}
            </p>
          </div>

          {(conditionLabel || subcategoryLabel) && (
            <div className="mt-6 grid grid-cols-2 gap-3 text-[13px]">
              {conditionLabel ? (
                <div className="rounded-2xl bg-[#f7f8f4] px-4 py-3">
                  <p className="text-[11px] text-[#9ca3af]">{t.condition}</p>
                  <p className="mt-1 font-medium text-[var(--tg-ink)]">{conditionLabel}</p>
                </div>
              ) : null}
              {subcategoryLabel ? (
                <div className="rounded-2xl bg-[#f7f8f4] px-4 py-3">
                  <p className="text-[11px] text-[#9ca3af]">{t.subcategory}</p>
                  <p className="mt-1 font-medium text-[var(--tg-ink)]">{subcategoryLabel}</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
