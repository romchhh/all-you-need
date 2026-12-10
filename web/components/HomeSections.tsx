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
    <div className="tg-container pb-4 pt-5 sm:pb-9 sm:pt-7">
      <section>
        <div className="grid items-start gap-3 lg:grid-cols-[188px_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[208px_minmax(0,1fr)] xl:gap-10">
          <div className="flex items-end justify-between gap-3 pt-1 lg:block">
            <div className="min-w-0 flex-1">
              <h1 className="text-[20px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
                {t.businesses}
              </h1>
              <p className="mt-1.5 max-w-[240px] text-[12px] leading-snug text-[var(--tg-muted)] sm:mt-2 sm:text-[13px]">
                {t.businessesSubtitle}
              </p>
            </div>
            <Link
              href={withLang('/businesses', lang)}
              className="tg-btn-lime mt-0 h-9 shrink-0 px-3 text-[12px] sm:h-9 sm:px-3.5 sm:text-[12px] lg:mt-4 lg:h-9 lg:px-3.5 lg:text-[12px]"
            >
              <span className="text-[var(--tg-ink)]">{t.allBusinesses}</span>
              <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
            </Link>
          </div>

          <div className="min-w-0 lg:pl-2 xl:pl-3">
            <BusinessStrip cards={businesses} reviewsWord={t.reviews} />
            <div className="mt-4 border-t border-[var(--tg-border)] pt-3.5 sm:mt-5 sm:pt-4">
              <div className="flex flex-col items-center gap-2.5 text-center sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:text-left">
                <div className="max-w-lg">
                  <p className="text-[14px] font-semibold text-[var(--tg-ink)] sm:text-[15px]">
                    {t.businessCtaTitle}
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-[var(--tg-muted)] sm:text-[13px]">
                    {t.businessCtaSubtitle}
                  </p>
                </div>
                <Link
                  href={withLang('/business/edit', lang)}
                  className="tg-btn-lime h-9 w-fit shrink-0 px-3.5 text-[12px] sm:h-9 sm:px-4 sm:text-[12px]"
                >
                  <span className="text-[var(--tg-ink)]">{t.createBusiness}</span>
                  <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-8 sm:mt-11">
        <h2 className="text-[20px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
          {t.popularCategories}
        </h2>
        <p className="mt-1.5 text-[12px] text-[var(--tg-muted)] sm:mt-2 sm:text-[13px]">
          {t.popularSubtitle}
        </p>

        <div className="mt-4 grid gap-5 sm:mt-5 sm:gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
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
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <h3 className="text-[13px] font-semibold text-[var(--tg-ink)] sm:text-[14px]">
                    {t.categories[block.key]}
                  </h3>
                  <Link
                    href={withLang(block.href, lang)}
                    className="inline-flex items-center gap-0.5 text-[12px] text-[var(--tg-ink)] hover:opacity-70"
                  >
                    {t.viewAll}
                    <ArrowDownLeft size={12} className="text-current" aria-hidden />
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {tiles.slice(0, 4).map((tile, index) =>
                    tile.id > 0 ? (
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
