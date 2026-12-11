import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { ListingCard } from '@/components/ListingCard';
import { EmptyState } from '@/components/EmptyState';
import { listCatalog } from '@/lib/listings';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?:
    | Promise<{ lang?: string; city?: string; q?: string; free?: string }>
    | { lang?: string; city?: string; q?: string; free?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const q = (sp?.q || '').trim();
  const t = getLocale(lang);
  return pageMetadata({
    title: q ? `${t.searchPlaceholder}: ${q}` : t.searchPlaceholder,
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
  const t = getLocale(lang);
  const q = (sp?.q || '').trim();
  const freeOnly = sp?.free === '1' || sp?.free === 'true';

  const cards = await listCatalog({
    lang,
    search: q || undefined,
    freeOnly: freeOnly || undefined,
    sort: 'newest',
    limit: 48,
  });

  return (
    <div className="tg-container py-8 sm:py-10">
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
            {cards.length} {t.listingsWord}
          </p>
        </div>
        <form
          action="/search"
          className="flex h-11 w-full max-w-md items-center gap-2 rounded-full border border-[var(--tg-border)] bg-white px-4 sm:h-12"
        >
          <Search size={16} className="shrink-0 text-[var(--tg-muted)]" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder={t.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--tg-ink)] outline-none placeholder:text-[var(--tg-muted)]"
          />
          <input type="hidden" name="lang" value={lang} />
          {sp?.city ? <input type="hidden" name="city" value={sp.city} /> : null}
        </form>
      </div>

      {cards.length === 0 ? (
        <EmptyState
          title={lang === 'uk' ? 'Нічого не знайдено' : 'Ничего не найдено'}
          hint={
            lang === 'uk'
              ? 'Спробуйте інший запит або перегляньте категорії.'
              : 'Попробуйте другой запрос или посмотрите категории.'
          }
          href={withLang('/', lang)}
          cta={lang === 'uk' ? 'На головну' : 'На главную'}
        />
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5">
          {cards.map((card) => (
            <ListingCard key={card.id} card={card} />
          ))}
        </div>
      )}

      <div className="mt-10">
        <Link
          href={withLang('/', lang)}
          className="text-[13px] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
        >
          ← Home
        </Link>
      </div>
    </div>
  );
}
