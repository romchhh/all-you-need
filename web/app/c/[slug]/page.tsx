import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { ListingCard } from '@/components/ListingCard';
import { SegmentedControl } from '@/components/SegmentedControl';
import { resolveLocaleKey } from '@/lib/categories';
import { listCatalog } from '@/lib/listings';
import { getLocale, type Lang } from '@/lib/i18n';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  params?: Promise<{ slug: string }> | { slug: string };
  searchParams?:
    | Promise<{ lang?: string; city?: string; q?: string; sort?: string }>
    | { lang?: string; city?: string; q?: string; sort?: string };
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
  const t = getLocale(lang);
  const slug = p?.slug || 'home';
  const localeKey = resolveLocaleKey(slug);
  const title = localeKey ? t.categories[localeKey] : slug;

  const sort =
    sp?.sort === 'popular' || sp?.sort === 'price_low' || sp?.sort === 'price_high'
      ? sp.sort
      : 'newest';

  const cards = await listCatalog({
    lang,
    categorySlug: slug,
    search: sp?.q,
    sort,
    limit: 48,
  });

  return (
      <div className="tg-container py-8 sm:py-10">
        <JsonLd
          data={breadcrumbJsonLd([
            { name: 'TradeGround', path: '/' },
            { name: title, path: `/c/${slug}` },
          ])}
        />
        <div className="mb-2 flex items-center gap-2 text-[13px] text-[#9ca3af]">
          <Link href={withLang('/', lang)} className="hover:text-[var(--tg-ink)]">
            TradeGround
          </Link>
          <ChevronRight size={14} />
          <span className="text-[var(--tg-ink)]">{title}</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
              {title}
            </h1>
            <p className="mt-2 text-[14px] text-[var(--tg-muted)]">
              {cards.length} · {t.popularSubtitle}
            </p>
          </div>
          <SegmentedControl
            value={sort === 'popular' ? 'popular' : 'newest'}
            options={[
              {
                value: 'popular',
                label: t.feedForYou,
                href: `${withLang(`/c/${slug}`, lang)}?sort=popular`,
              },
              {
                value: 'newest',
                label: t.feedNew,
                href: `${withLang(`/c/${slug}`, lang)}?sort=newest`,
              },
            ]}
          />
        </div>

        {cards.length === 0 ? (
          <p className="mt-12 text-center text-[14px] text-[#9ca3af]">{t.noListings}</p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {cards.map((card) => (
              <ListingCard key={card.id} card={card} />
            ))}
          </div>
        )}
      </div>
  );
}
