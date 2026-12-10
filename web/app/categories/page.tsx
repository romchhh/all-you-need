import type { Metadata } from 'next';
import Link from 'next/link';
import { listCategoryCounts } from '@/lib/categories';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = sp?.lang === 'uk' ? 'uk' : 'ru';
  const t = getLocale(lang);
  return pageMetadata({
    title: t.allCategories,
    description:
      lang === 'uk'
        ? 'Усі категорії оголошень TradeGround у Німеччині.'
        : 'Все категории объявлений TradeGround в Германии.',
    path: '/categories',
    lang,
  });
}

export default async function CategoriesPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = sp?.lang === 'uk' ? 'uk' : 'ru';
  const t = getLocale(lang);
  const categories = await listCategoryCounts();

  return (
    <div className="tg-container py-8 sm:py-12">
      <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
        {t.allCategories}
      </h1>
      <p className="mt-2 text-[14px] text-[var(--tg-muted)]">{t.popularSubtitle}</p>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {categories.map((item) => (
          <Link
            key={item.id}
            href={`/c/${item.slug}?lang=${lang}`}
            className="rounded-2xl border border-[var(--tg-border)] bg-[#fafbf8] px-4 py-5 transition hover:border-[var(--tg-lime)] hover:bg-[var(--tg-lime-soft)]/40"
          >
            <span className="block text-[14px] font-semibold text-[var(--tg-ink)]">
              {t.categories[item.localeKey]}
            </span>
            <span className="mt-1 block text-[12px] text-[var(--tg-muted)]">
              {item.count}{' '}
              {lang === 'uk' ? 'оголошень' : 'объявлений'}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
