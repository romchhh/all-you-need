import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { BusinessCatalogGrid } from '@/components/BusinessCatalogGrid';
import { CatalogGrid } from '@/components/CatalogGrid';
import { EmptyState } from '@/components/EmptyState';
import { SearchFiltersBar } from '@/components/SearchFiltersBar';
import { SearchSubscribeButton } from '@/components/SearchSubscribeButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import { countAllBusinesses, listAllBusinesses } from '@/lib/home';
import { countCatalog, listCatalog } from '@/lib/listings';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { getRequestCity } from '@/lib/request-city';
import { withLang } from '@/lib/locale-path';
import { hydrateFavoriteFlags } from '@/lib/hydrate-favorites';
import { listingsCountLabel } from '@/lib/catalog-filters';
import { requireSessionUserId } from '@/lib/session-user';
import { SearchDiscover } from '@/components/SearchDiscover';
import { SearchHistoryTracker } from '@/components/SearchHistoryTracker';
import type { BusinessCatalogFilters } from '@/lib/home';

type SearchParams = {
  lang?: string;
  city?: string;
  q?: string;
  free?: string;
  sort?: string;
  category?: string;
  sub?: string;
  condition?: string;
  currency?: string;
  priceMin?: string;
  priceMax?: string;
  entity?: string;
  sphere?: string;
  direction?: string;
  area?: string;
  minRating?: string;
  bizSort?: string;
};

type PageProps = {
  searchParams?: Promise<SearchParams> | SearchParams;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const q = (sp?.q || '').trim();
  const t = getLocale(lang);
  return pageMetadata({
    title: q
      ? lang === 'uk'
        ? `Пошук: ${q}`
        : `Поиск: ${q}`
      : t.searchPlaceholder,
    description:
      lang === 'uk'
        ? 'Пошук оголошень на TradeGround.'
        : 'Поиск объявлений на TradeGround.',
    path: q ? `/search?q=${encodeURIComponent(q)}` : '/search',
    lang,
    noIndex: Boolean(q),
  });
}

export default async function SearchPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const city = await getRequestCity(sp?.city);
  const t = getLocale(lang);
  const q = (sp?.q || '').trim();
  const freeOnly = sp?.free === '1' || sp?.free === 'true';
  const entity = sp?.entity === 'businesses' ? 'businesses' : 'listings';
  const sort =
    sp?.sort === 'popular' || sp?.sort === 'price_low' || sp?.sort === 'price_high'
      ? sp.sort
      : 'newest';
  const category = (sp?.category || '').trim() || undefined;
  const subcategory = (sp?.sub || '').trim() || undefined;
  const currency = (sp?.currency || '').trim() || undefined;
  const condition = sp?.condition === 'new' || sp?.condition === 'used' ? sp.condition : undefined;
  const priceMin = Number(sp?.priceMin);
  const priceMax = Number(sp?.priceMax);

  const listingQuery = {
    lang,
    search: q || undefined,
    freeOnly: freeOnly || undefined,
    city,
    sort,
    categorySlug: category,
    subcategory,
    currency,
    condition,
    priceMin: Number.isFinite(priceMin) && sp?.priceMin ? priceMin : undefined,
    priceMax: Number.isFinite(priceMax) && sp?.priceMax ? priceMax : undefined,
    limit: 24,
  } as const;

  const viewerId = await requireSessionUserId();
  const listingCards =
    entity === 'listings' ? await hydrateFavoriteFlags(await listCatalog(listingQuery)) : [];
  const listingTotal = entity === 'listings' ? await countCatalog(listingQuery) : 0;
  const businessFilters: BusinessCatalogFilters = {
    sphere: (sp?.sphere || '').trim() || undefined,
    direction: (sp?.direction || '').trim() || undefined,
    serviceArea:
      sp?.area === 'city_only' || sp?.area === 'city_radius' || sp?.area === 'all_germany'
        ? sp.area
        : undefined,
    minRating: Number(sp?.minRating) > 0 ? Number(sp?.minRating) : undefined,
    sort:
      sp?.bizSort === 'rating' || sp?.bizSort === 'newest' || sp?.bizSort === 'followers'
        ? sp.bizSort
        : 'followers',
  };
  const businessCards =
    entity === 'businesses'
      ? await listAllBusinesses(lang, 24, city, q || undefined, 0, businessFilters)
      : [];
  const businessTotal =
    entity === 'businesses' ? await countAllBusinesses(city, q || undefined, businessFilters) : 0;
  const total = entity === 'businesses' ? businessTotal : listingTotal;

  const sortQs = (next: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (freeOnly) params.set('free', '1');
    if (city) params.set('city', city);
    if (category) params.set('category', category);
    if (subcategory) params.set('sub', subcategory);
    if (condition) params.set('condition', condition);
    if (currency) params.set('currency', currency);
    if (sp?.priceMin) params.set('priceMin', sp.priceMin);
    if (sp?.priceMax) params.set('priceMax', sp.priceMax);
    if (next !== 'newest') params.set('sort', next);
    const qs = params.toString();
    return `${withLang('/search', lang)}${qs ? `?${qs}` : ''}`;
  };

  return (
    <div className="tg-container py-8 pb-24 sm:py-10 md:pb-10">
      <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {freeOnly
              ? t.freeCategory
              : q
                ? lang === 'uk'
                  ? `Пошук: «${q}»`
                  : `Поиск: «${q}»`
                : t.searchPlaceholder}
          </h1>
          <p className="mt-2 text-[14px] text-[var(--tg-muted)]">
            {entity === 'businesses'
              ? lang === 'uk'
                ? `${total} бізнесів`
                : `${total} бизнесов`
              : listingsCountLabel(total, lang)}
          </p>
        </div>
        <form
          action={withLang('/search', lang)}
          className="flex h-11 w-full max-w-md items-center gap-2 rounded-full border border-[var(--tg-border)] bg-white px-4 sm:h-12"
        >
          <Search size={16} className="shrink-0 text-[var(--tg-muted)]" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder={t.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--tg-ink)] outline-none placeholder:text-[var(--tg-muted)]"
          />
          {city ? <input type="hidden" name="city" value={city} /> : null}
          {freeOnly ? <input type="hidden" name="free" value="1" /> : null}
          {sort !== 'newest' ? <input type="hidden" name="sort" value={sort} /> : null}
          {category ? <input type="hidden" name="category" value={category} /> : null}
          {subcategory ? <input type="hidden" name="sub" value={subcategory} /> : null}
          {condition ? <input type="hidden" name="condition" value={condition} /> : null}
          {currency ? <input type="hidden" name="currency" value={currency} /> : null}
          {sp?.priceMin ? <input type="hidden" name="priceMin" value={sp.priceMin} /> : null}
          {sp?.priceMax ? <input type="hidden" name="priceMax" value={sp.priceMax} /> : null}
          {entity === 'businesses' ? <input type="hidden" name="entity" value="businesses" /> : null}
          {sp?.sphere ? <input type="hidden" name="sphere" value={sp.sphere} /> : null}
          {sp?.direction ? <input type="hidden" name="direction" value={sp.direction} /> : null}
          {sp?.area ? <input type="hidden" name="area" value={sp.area} /> : null}
          {sp?.minRating ? <input type="hidden" name="minRating" value={sp.minRating} /> : null}
          {sp?.bizSort ? <input type="hidden" name="bizSort" value={sp.bizSort} /> : null}
        </form>
      </div>

      <SearchFiltersBar
        lang={lang}
        t={t}
        filters={{
          q,
          city,
          sort,
          free: freeOnly,
          category,
          subcategory,
          condition,
          currency,
          priceMin: sp?.priceMin,
          priceMax: sp?.priceMax,
          entity,
          sphere: businessFilters.sphere,
          direction: businessFilters.direction,
          serviceArea: businessFilters.serviceArea,
          minRating: sp?.minRating,
          bizSort: businessFilters.sort,
        }}
      />

      {q ? <SearchHistoryTracker query={q} /> : null}
      {!q && entity === 'listings' ? <SearchDiscover lang={lang} city={city} /> : null}

      {entity === 'listings' ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            value={sort}
            options={[
              { value: 'newest', label: t.feedNew, href: sortQs('newest') },
              { value: 'popular', label: lang === 'uk' ? 'Популярні' : 'Популярные', href: sortQs('popular') },
              { value: 'price_low', label: lang === 'uk' ? 'Дешевші' : 'Дешевле', href: sortQs('price_low') },
              { value: 'price_high', label: lang === 'uk' ? 'Дорожчі' : 'Дороже', href: sortQs('price_high') },
            ]}
          />
          {q ? (
            <SearchSubscribeButton
              query={q}
              lang={lang}
              signedIn={viewerId != null}
              mode="listings"
            />
          ) : null}
        </div>
      ) : q ? (
        <div className="mb-6">
          <SearchSubscribeButton query={q} lang={lang} signedIn={viewerId != null} mode="businesses" />
        </div>
      ) : null}

      {entity === 'businesses' ? (
        businessCards.length === 0 ? (
          <EmptyState
            title={lang === 'uk' ? 'Бізнесів не знайдено' : 'Бизнесы не найдены'}
            hint={
              lang === 'uk'
                ? 'Спробуйте інший запит або місто.'
                : 'Попробуйте другой запрос или город.'
            }
            href={withLang('/businesses', lang)}
            cta={t.allBusinesses}
          />
        ) : (
          <BusinessCatalogGrid
            initialCards={businessCards}
            total={businessTotal}
            lang={lang}
            query={{
              q,
              city,
              sphere: businessFilters.sphere,
              direction: businessFilters.direction,
              area: businessFilters.serviceArea,
              minRating: sp?.minRating,
              bizSort: businessFilters.sort,
            }}
          />
        )
      ) : listingCards.length === 0 ? (
        <EmptyState
          title={lang === 'uk' ? 'Нічого не знайдено' : 'Ничего не найдено'}
          hint={
            lang === 'uk'
              ? 'Спробуйте інший запит, фільтри або місто.'
              : 'Попробуйте другой запрос, фильтры или город.'
          }
          href={`${withLang('/search', lang)}${city ? `?city=${encodeURIComponent(city)}` : ''}`}
          cta={lang === 'uk' ? 'Скинути пошук' : 'Сбросить поиск'}
        />
      ) : (
        <CatalogGrid
          initialCards={listingCards}
          total={listingTotal}
          lang={lang}
          query={{
            q,
            city,
            sort,
            free: freeOnly,
            category,
            sub: subcategory,
            condition,
            currency,
            priceMin: sp?.priceMin,
            priceMax: sp?.priceMax,
          }}
        />
      )}

      <div className="mt-10">
        <Link
          href={withLang('/', lang)}
          className="text-[13px] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
        >
          {lang === 'uk' ? '← На головну' : '← На главную'}
        </Link>
      </div>
    </div>
  );
}
