import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Search } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { CatalogGrid } from '@/components/CatalogGrid';
import { SegmentedControl } from '@/components/SegmentedControl';
import { resolveLocaleKey } from '@/lib/categories';
import { formatSubcategoryLabel } from '@/lib/listing-labels';
import { countCatalog, listCatalog } from '@/lib/listings';
import { getRequestCity } from '@/lib/request-city';
import { getLocale, type Lang } from '@/lib/i18n';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { hydrateFavoriteFlags } from '@/lib/hydrate-favorites';
import { listingsCountLabel } from '@/lib/catalog-filters';
import { EmptyState } from '@/components/EmptyState';
import { SearchFiltersBar } from '@/components/SearchFiltersBar';
import { findMenuCategory } from '@/lib/category-menu';
import { redirect } from 'next/navigation';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?:
    | Promise<{
        lang?: string;
        city?: string;
        q?: string;
        sort?: string;
        sub?: string;
        condition?: string;
        currency?: string;
        priceMin?: string;
        priceMax?: string;
        free?: string;
      }>
    | {
        lang?: string;
        city?: string;
        q?: string;
        sort?: string;
        sub?: string;
        condition?: string;
        currency?: string;
        priceMin?: string;
        priceMax?: string;
        free?: string;
      };
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const slug = p?.slug || 'home';
  const localeKey = resolveLocaleKey(slug);
  const title = localeKey ? t.categories[localeKey] : slug;
  return pageMetadata({
    title,
    description:
      lang === 'uk'
        ? `Оголошення в категорії «${title}» на TradeGround — маркетплейс у Німеччині.`
        : `Объявления в категории «${title}» на TradeGround — маркетплейс в Германии.`,
    path: `/c/${slug}`,
    lang,
  });
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  const p = params instanceof Promise ? await params : params;
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const city = await getRequestCity(sp?.city);
  const t = getLocale(lang);
  const slug = p?.slug || 'home';
  if (slug === 'free') {
    const params = new URLSearchParams();
    params.set('free', '1');
    if (sp?.city) params.set('city', sp.city);
    redirect(`${withLang('/search', lang)}?${params.toString()}`);
  }
  const localeKey = resolveLocaleKey(slug);
  const categoryTitle = localeKey ? t.categories[localeKey] : slug;
  const sub = (sp?.sub || '').trim();
  const subLabel = sub ? formatSubcategoryLabel(sub, lang) : null;
  const title = subLabel || categoryTitle;

  const sort =
    sp?.sort === 'popular' || sp?.sort === 'price_low' || sp?.sort === 'price_high'
      ? sp.sort
      : 'newest';

  const condition = sp?.condition === 'new' || sp?.condition === 'used' ? sp.condition : undefined;
  const currency = (sp?.currency || '').trim() || undefined;
  const priceMin = Number(sp?.priceMin);
  const priceMax = Number(sp?.priceMax);
  const freeOnly = sp?.free === '1' || sp?.free === 'true';
  const catalogQuery = {
    lang,
    categorySlug: slug,
    subcategory: sub || undefined,
    search: sp?.q,
    sort,
    city,
    condition,
    currency,
    freeOnly: freeOnly || undefined,
    priceMin: Number.isFinite(priceMin) && sp?.priceMin ? priceMin : undefined,
    priceMax: Number.isFinite(priceMax) && sp?.priceMax ? priceMax : undefined,
    limit: 24,
  } as const;
  const [cards, total] = await Promise.all([
    hydrateFavoriteFlags(await listCatalog(catalogQuery)),
    countCatalog(catalogQuery),
  ]);
  const menu = findMenuCategory(slug);

  const sortQs = (next: string) => {
    const params = new URLSearchParams();
    params.set('sort', next);
    if (sub) params.set('sub', sub);
    if (city) params.set('city', city);
    if (sp?.q) params.set('q', sp.q);
    if (condition) params.set('condition', condition);
    if (currency) params.set('currency', currency);
    if (sp?.priceMin) params.set('priceMin', sp.priceMin);
    if (sp?.priceMax) params.set('priceMax', sp.priceMax);
    if (freeOnly) params.set('free', '1');
    return `${withLang(`/c/${slug}`, lang)}?${params.toString()}`;
  };

  const subHref = (nextSub: string) => {
    const params = new URLSearchParams();
    if (sort !== 'newest') params.set('sort', sort);
    if (nextSub) params.set('sub', nextSub);
    if (city) params.set('city', city);
    if (sp?.q) params.set('q', sp.q);
    if (condition) params.set('condition', condition);
    if (currency) params.set('currency', currency);
    if (sp?.priceMin) params.set('priceMin', sp.priceMin);
    if (sp?.priceMax) params.set('priceMax', sp.priceMax);
    if (freeOnly) params.set('free', '1');
    const qs = params.toString();
    return `${withLang(`/c/${slug}`, lang)}${qs ? `?${qs}` : ''}`;
  };

  return (
      <div className="tg-container py-8 sm:py-10">
        <JsonLd
          data={breadcrumbJsonLd([
            { name: 'TradeGround', path: '/' },
            { name: categoryTitle, path: `/c/${slug}` },
            ...(subLabel ? [{ name: subLabel, path: `/c/${slug}?sub=${encodeURIComponent(sub)}` }] : []),
          ])}
        />
        <div className="mb-2 flex items-center gap-2 text-[13px] text-[#9ca3af]">
          <Link href={withLang('/', lang)} className="hover:text-[var(--tg-ink)]">
            TradeGround
          </Link>
          <ChevronRight size={14} />
          <Link href={withLang(`/c/${slug}`, lang)} className="hover:text-[var(--tg-ink)]">
            {categoryTitle}
          </Link>
          {subLabel ? (
            <>
              <ChevronRight size={14} />
              <span className="text-[var(--tg-ink)]">{subLabel}</span>
            </>
          ) : null}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
              {title}
            </h1>
            <p className="mt-2 text-[14px] text-[var(--tg-muted)]">
              {listingsCountLabel(total, lang)}
            </p>
          </div>
          <SegmentedControl
            value={sort}
            options={[
              {
                value: 'newest',
                label: t.feedNew,
                href: sortQs('newest'),
              },
              {
                value: 'popular',
                label: lang === 'uk' ? 'Популярні' : 'Популярные',
                href: sortQs('popular'),
              },
              {
                value: 'price_low',
                label: lang === 'uk' ? 'Дешевші' : 'Дешевле',
                href: sortQs('price_low'),
              },
              {
                value: 'price_high',
                label: lang === 'uk' ? 'Дорожчі' : 'Дороже',
                href: sortQs('price_high'),
              },
            ]}
          />
        </div>

        <form
          action={withLang(`/c/${slug}`, lang)}
          className="mt-5 flex h-11 w-full max-w-md items-center gap-2 rounded-full border border-[var(--tg-border)] bg-white px-4"
        >
          <Search size={16} className="shrink-0 text-[var(--tg-muted)]" aria-hidden />
          <input
            name="q"
            defaultValue={sp?.q || ''}
            placeholder={t.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--tg-ink)] outline-none placeholder:text-[var(--tg-muted)]"
          />
          {city ? <input type="hidden" name="city" value={city} /> : null}
          {sub ? <input type="hidden" name="sub" value={sub} /> : null}
          {sort !== 'newest' ? <input type="hidden" name="sort" value={sort} /> : null}
          {condition ? <input type="hidden" name="condition" value={condition} /> : null}
          {currency ? <input type="hidden" name="currency" value={currency} /> : null}
          {sp?.priceMin ? <input type="hidden" name="priceMin" value={sp.priceMin} /> : null}
          {sp?.priceMax ? <input type="hidden" name="priceMax" value={sp.priceMax} /> : null}
          {freeOnly ? <input type="hidden" name="free" value="1" /> : null}
        </form>

        <div className="mt-5">
          <SearchFiltersBar
            lang={lang}
            t={t}
            showEntityToggle={false}
            filters={{
              q: sp?.q,
              city,
              sort,
              free: freeOnly,
              category: slug,
              subcategory: sub || undefined,
              condition,
              currency,
              priceMin: sp?.priceMin,
              priceMax: sp?.priceMax,
            }}
          />
        </div>

        {menu?.subs?.length ? (
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            <Link
              href={subHref('')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
                !sub
                  ? 'bg-[var(--tg-header)] text-white'
                  : 'bg-[var(--tg-surface)] text-[var(--tg-ink)] hover:bg-[var(--tg-lime-soft)]'
              }`}
            >
              {lang === 'uk' ? 'Усі' : 'Все'}
            </Link>
            {menu.subs.map((item) => (
              <Link
                key={item.id}
                href={subHref(item.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
                  sub === item.id
                    ? 'bg-[var(--tg-header)] text-white'
                    : 'bg-[var(--tg-surface)] text-[var(--tg-ink)] hover:bg-[var(--tg-lime-soft)]'
                }`}
              >
                {formatSubcategoryLabel(item.id, lang) || item.id}
              </Link>
            ))}
          </div>
        ) : null}

        {cards.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              title={t.noListings}
              hint={
                lang === 'uk'
                  ? 'Спробуйте інше місто, підкатегорію або фільтри.'
                  : 'Попробуйте другой город, подкатегорию или фильтры.'
              }
              href={`${withLang(`/c/${slug}`, lang)}${city ? `?city=${encodeURIComponent(city)}` : ''}`}
              cta={lang === 'uk' ? 'Скинути фільтри' : 'Сбросить фильтры'}
            />
          </div>
        ) : (
          <div className="mt-8">
            <CatalogGrid
              initialCards={cards}
              total={total}
              lang={lang}
              query={{
                q: sp?.q,
                city,
                category: slug,
                sub,
                sort,
                free: freeOnly,
                condition,
                currency,
                priceMin: sp?.priceMin,
                priceMax: sp?.priceMax,
              }}
            />
          </div>
        )}
      </div>
  );
}
