import type { Metadata } from 'next';
import { CategoriesBento } from '@/components/CategoriesBento';
import { listCategoryShowcases } from '@/lib/categories';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { getRequestCity } from '@/lib/request-city';

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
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
  const lang: Lang = await getRequestLang(sp?.lang);
  const city = await getRequestCity(sp?.city);
  const t = getLocale(lang);
  const categories = await listCategoryShowcases(city);

  return (
    <div className="tg-container py-8 sm:py-12">
      <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[40px]">
        {t.allCategories}
      </h1>
      <p className="mt-2 max-w-xl text-[14px] text-[var(--tg-muted)] sm:text-[15px]">
        {city
          ? lang === 'uk'
            ? 'Усі категорії оголошень у вибраному місті.'
            : 'Все категории объявлений в выбранном городе.'
          : t.popularSubtitle}
      </p>
      <CategoriesBento categories={categories} lang={lang} t={t} />
    </div>
  );
}
