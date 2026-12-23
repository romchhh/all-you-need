import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
import { BusinessStrip } from '@/components/BusinessStrip';
import { ListingOverlayCard } from '@/components/ListingOverlayCard';
import { ListingsFeed } from '@/components/ListingsFeed';
import { RealtySection } from '@/components/RealtySection';
import type { Lang } from '@/lib/i18n';
import type { PopularBlock, RealtySectionData, WebBusinessCard, WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';

export function HomeSections({
  t,
  lang,
  businesses,
  popular,
  realty,
  feed,
  city,
}: {
  t: WebLocale;
  lang: Lang;
  businesses: WebBusinessCard[];
  popular: PopularBlock[];
  realty: RealtySectionData;
  feed: { forYou: WebListingCard[]; newest: WebListingCard[] };
  city?: string;
}) {
  const allGermany = !city;
  return (
    <div className="tg-container pb-8 pt-5 sm:pb-9 sm:pt-7">
      <section>
        {/* Mobile businesses — matches Mini App home spacing */}
        <div className="lg:hidden">
          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 text-[28px] font-bold leading-none tracking-tight text-[var(--tg-ink)]">
              {t.businesses}
            </h1>
            <Link
              href={withLang('/businesses', lang)}
              className="mt-1.5 inline-flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-[var(--tg-ink)]"
            >
              {t.allBusinesses}
              <ArrowDownLeft size={13} className="text-current" aria-hidden />
            </Link>
          </div>
          <p className="mt-2.5 max-w-[280px] text-[13px] leading-snug text-[var(--tg-muted)]">
            {city ? t.businessesSubtitle : t.businessesSubtitleAll}
          </p>

          <div className="mt-5">
            <BusinessStrip cards={businesses} lang={lang} allGermany={allGermany} />
          </div>

          <div className="mt-6">
            <p className="text-[15px] font-bold leading-snug tracking-tight text-[var(--tg-ink)]">
              {t.businessCtaTitle}
            </p>
            <p className="mt-1.5 text-[13px] leading-snug text-[var(--tg-muted)]">
              {t.businessCtaSubtitle}
            </p>
            <Link
              href={withLang('/business/edit', lang)}
              className="tg-btn-lime mt-4 flex h-12 w-full items-center justify-center gap-1.5 text-[14px] font-semibold"
            >
              <span className="text-[var(--tg-ink)]">{t.createBusiness}</span>
              <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Desktop businesses layout */}
        <div className="hidden items-start gap-3 lg:grid lg:grid-cols-[188px_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[208px_minmax(0,1fr)] xl:gap-10">
          <div className="pt-1">
            <div className="min-w-0">
              <h1 className="text-[32px] font-bold leading-none tracking-tight text-[var(--tg-ink)]">
                {t.businesses}
              </h1>
              <p className="mt-2 max-w-[260px] text-[14px] leading-snug text-[var(--tg-muted)]">
                {city ? t.businessesSubtitle : t.businessesSubtitleAll}
              </p>
            </div>
            <Link
              href={withLang('/businesses', lang)}
              className="tg-btn-lime mt-4 inline-flex h-9 shrink-0 px-3.5 text-[13px]"
            >
              <span className="text-[var(--tg-ink)]">{t.allBusinesses}</span>
              <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
            </Link>
          </div>

          <div className="min-w-0 lg:pl-12 xl:pl-16">
            <BusinessStrip cards={businesses} lang={lang} allGermany={allGermany} />
            <div className="mt-3 border-t border-[var(--tg-border)] pt-3">
              <div className="flex flex-row items-center justify-between gap-5">
                <div className="max-w-lg">
                  <p className="text-[15px] font-bold tracking-tight text-[var(--tg-ink)]">
                    {t.businessCtaTitle}
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-[var(--tg-muted)]">
                    {t.businessCtaSubtitle}
                  </p>
                </div>
                <Link
                  href={withLang('/business/edit', lang)}
                  className="tg-btn-lime h-9 w-fit shrink-0 px-4 text-[13px]"
                >
                  <span className="text-[var(--tg-ink)]">{t.createBusiness}</span>
                  <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-7 border-t border-[var(--tg-border)] lg:mt-10 lg:border-0" />

      <section className="mt-6 sm:mt-11 lg:mt-0">
        <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
          {t.popularCategories}
        </h2>
        <p className="mt-2 text-[13px] leading-snug text-[var(--tg-muted)] sm:mt-2 sm:text-[15px]">
            {city
              ? lang === 'uk'
                ? 'Цікаві пропозиції у вибраному місті.'
                : 'Интересные предложения в выбранном городе.'
              : t.popularSubtitle}
        </p>

        <div className="mt-5 grid gap-6 sm:mt-5 sm:gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {popular.map((block) => {
            const tiles = block.tiles.filter((tile) => tile.id > 0).slice(0, 4);
            return (
              <div key={block.key}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-[15px] font-bold text-[var(--tg-ink)] sm:text-[17px]">
                    {t.categories[block.key]}
                  </h3>
                  <Link
                    href={withLang(block.href, lang)}
                    className="inline-flex items-center gap-0.5 text-[13px] text-[var(--tg-ink)] hover:opacity-70 sm:text-[14px]"
                  >
                    {t.viewAll}
                    <ArrowDownLeft size={12} className="text-current sm:h-[13px] sm:w-[13px]" aria-hidden />
                  </Link>
                </div>
                {tiles.length === 0 ? (
                  <Link
                    href={withLang(block.href, lang)}
                    className="flex min-h-[132px] items-center justify-center rounded-[20px] border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-4 text-center text-[13px] text-[var(--tg-muted)]"
                  >
                    {lang === 'uk' ? 'Поки немає оголошень у цій категорії' : 'Пока нет объявлений в этой категории'}
                  </Link>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-2">
                    {tiles.map((tile) => (
                      <ListingOverlayCard key={tile.id} card={tile} className="aspect-square" />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <RealtySection t={t} lang={lang} data={realty} />

      <ListingsFeed
        forYou={feed.forYou}
        newest={feed.newest}
        title={t.feedTitle}
        forYouLabel={t.feedForYou}
        newLabel={t.feedNew}
        viewAll={t.viewAll}
        cityScoped={Boolean(city)}
      />
    </div>
  );
}
