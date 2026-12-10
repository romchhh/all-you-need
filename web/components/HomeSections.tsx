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
}: {
  t: WebLocale;
  lang: Lang;
  businesses: WebBusinessCard[];
  popular: PopularBlock[];
  realty: RealtySectionData;
  feed: { forYou: WebListingCard[]; newest: WebListingCard[] };
}) {
  return (
    <div className="tg-container pb-4 pt-6 sm:pb-12 sm:pt-10">
      <section>
        <div className="grid items-start gap-4 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[220px_minmax(0,1fr)] xl:gap-8">
          <div className="flex items-end justify-between gap-3 pt-1 lg:block">
            <div className="min-w-0 flex-1">
              <h1 className="text-[22px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
                {t.businesses}
              </h1>
              <p className="mt-2 max-w-[240px] text-[12px] leading-snug text-[var(--tg-muted)] sm:mt-3 sm:text-[14px]">
                {t.businessesSubtitle}
              </p>
            </div>
            <Link href={withLang('/businesses', lang)} className="tg-btn-lime mt-0 shrink-0 px-3 py-2 text-[12px] sm:px-4 sm:text-[13px] lg:mt-5">
              <span className="text-[var(--tg-ink)]">{t.allBusinesses}</span>
              <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
            </Link>
          </div>

          <div className="min-w-0">
            <BusinessStrip cards={businesses} reviewsWord={t.reviews} />
            <div className="mt-5 border-t border-[var(--tg-border)] pt-4 sm:mt-6 sm:pt-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <div className="max-w-lg">
                  <p className="text-[15px] font-semibold text-[var(--tg-ink)] sm:text-[16px]">
                    {t.businessCtaTitle}
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-[var(--tg-muted)]">
                    {t.businessCtaSubtitle}
                  </p>
                </div>
                <Link
                  href={withLang('/business/edit', lang)}
                  className="tg-btn-lime w-fit shrink-0 px-5 py-2.5 text-[13px] sm:text-[14px]"
                >
                  <span className="text-[var(--tg-ink)]">{t.createBusiness}</span>
                  <ArrowDownLeft size={15} className="text-[var(--tg-ink)]" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-10 sm:mt-16">
        <h2 className="text-[22px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
          {t.popularCategories}
        </h2>
        <p className="mt-2 text-[12px] text-[var(--tg-muted)] sm:mt-3 sm:text-[14px]">
          {t.popularSubtitle}
        </p>

        <div className="mt-5 grid gap-6 sm:mt-8 sm:gap-7 md:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {popular.map((block) => {
            const tiles = [...block.tiles];
            while (tiles.length < 4) {
              tiles.push({
                id: -tiles.length - 1,
                href: block.href,
                title: '',
                priceLabel: '',
                city: '',
                imageUrl: null,
                timeAgo: '',
              });
            }
            return (
              <div key={block.key}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-[14px] font-semibold text-[var(--tg-ink)] sm:text-[15px]">
                    {t.categories[block.key]}
                  </h3>
                  <Link
                    href={withLang(block.href, lang)}
                    className="inline-flex items-center gap-0.5 text-[12px] text-[var(--tg-ink)] hover:opacity-70 sm:text-[13px]"
                  >
                    {t.viewAll}
                    <ArrowDownLeft size={13} className="text-current" aria-hidden />
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  {tiles.slice(0, 4).map((tile, index) =>
                    tile.id > 0 && tile.imageUrl ? (
                      <ListingOverlayCard key={tile.id} card={tile} className="aspect-square" />
                    ) : (
                      <Link
                        key={`${block.key}-empty-${index}`}
                        href={withLang(block.href, lang)}
                        className="aspect-square overflow-hidden rounded-2xl bg-[var(--tg-surface)]"
                      />
                    ),
                  )}
                </div>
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
      />
    </div>
  );
}
