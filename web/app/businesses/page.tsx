import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { getLocale, type Lang } from '@/lib/i18n';
import { countAllBusinesses, listAllBusinesses, type BusinessCatalogFilters } from '@/lib/home';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { getRequestCity } from '@/lib/request-city';
import { EmptyState } from '@/components/EmptyState';
import { withLang } from '@/lib/locale-path';
import { BusinessCatalogGrid } from '@/components/BusinessCatalogGrid';
import { SearchFiltersBar } from '@/components/SearchFiltersBar';

type PageProps = {
  searchParams?:
    | Promise<{
        lang?: string;
        city?: string;
        q?: string;
        sphere?: string;
        direction?: string;
        area?: string;
        minRating?: string;
        bizSort?: string;
      }>
    | {
        lang?: string;
        city?: string;
        q?: string;
        sphere?: string;
        direction?: string;
        area?: string;
        minRating?: string;
        bizSort?: string;
      };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  return pageMetadata({
    title: t.allBusinesses,
    description: t.businessesSubtitle,
    path: '/businesses',
    lang,
  });
}

export default async function BusinessesPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const city = await getRequestCity(sp?.city);
  const q = (sp?.q || '').trim();
  const t = getLocale(lang);
  const filters: BusinessCatalogFilters = {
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
  const [cards, total] = await Promise.all([
    listAllBusinesses(lang, 24, city, q || undefined, 0, filters),
    countAllBusinesses(city, q || undefined, filters),
  ]);

  return (
    <div className="tg-container py-8 pb-24 sm:py-12 md:pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[36px]">
            {t.allBusinesses}
          </h1>
          <p className="mt-3 text-[15px] text-[var(--tg-muted)]">
            {city ? t.businessesSubtitle : t.businessesSubtitleAll}
          </p>
        </div>
        <form
          action={withLang('/businesses', lang)}
          className="flex h-11 w-full max-w-md items-center gap-2 rounded-full border border-[var(--tg-border)] bg-white px-4"
        >
          <Search size={16} className="shrink-0 text-[var(--tg-muted)]" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder={lang === 'uk' ? 'Пошук бізнесу' : 'Поиск бизнеса'}
            className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[var(--tg-muted)]"
          />
          {city ? <input type="hidden" name="city" value={city} /> : null}
          {sp?.sphere ? <input type="hidden" name="sphere" value={sp.sphere} /> : null}
          {sp?.direction ? <input type="hidden" name="direction" value={sp.direction} /> : null}
          {sp?.area ? <input type="hidden" name="area" value={sp.area} /> : null}
          {sp?.minRating ? <input type="hidden" name="minRating" value={sp.minRating} /> : null}
          {sp?.bizSort ? <input type="hidden" name="bizSort" value={sp.bizSort} /> : null}
        </form>
      </div>

      <div className="mt-6">
        <SearchFiltersBar
          lang={lang}
          t={t}
          showEntityToggle={false}
          businessesOnly
          filters={{
            q,
            city,
            entity: 'businesses',
            sphere: filters.sphere,
            direction: filters.direction,
            serviceArea: filters.serviceArea,
            minRating: sp?.minRating,
            bizSort: filters.sort,
          }}
        />
      </div>

      {cards.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title={
              q
                ? lang === 'uk'
                  ? 'Нічого не знайдено'
                  : 'Ничего не найдено'
                  : city
                    ? lang === 'uk'
                      ? 'Немає бізнесів у цьому місті'
                      : 'Нет бизнесов в этом городе'
                    : lang === 'uk'
                      ? 'Поки немає бізнес-профілів'
                      : 'Пока нет бизнес-профилей'
            }
            hint={city ? t.businessesSubtitle : t.businessesSubtitleAll}
            href={withLang('/business/new', lang)}
            cta={t.createBusiness}
          />
        </div>
      ) : (
        <div className="mt-8">
          <BusinessCatalogGrid
            initialCards={cards}
            total={total}
            lang={lang}
            query={{
              q,
              city,
              sphere: filters.sphere,
              direction: filters.direction,
              area: filters.serviceArea,
              minRating: sp?.minRating,
              bizSort: filters.sort,
            }}
          />
        </div>
      )}

      <div className="mt-12 rounded-[24px] bg-[var(--tg-header)] px-6 py-8 text-center text-white sm:px-10">
        <h2 className="text-[20px] font-bold sm:text-[24px]">{t.businessCtaTitle}</h2>
        <p className="mx-auto mt-2 max-w-lg text-[14px] text-white/75">{t.businessCtaSubtitle}</p>
        <Link
          href={withLang('/business/new', lang)}
          className="mt-5 inline-flex rounded-full bg-[var(--tg-lime)] px-5 py-2.5 text-[13px] font-semibold text-[var(--tg-ink)]"
        >
          <span className="text-[var(--tg-ink)]">{t.createBusiness}</span>
        </Link>
      </div>
    </div>
  );
}
