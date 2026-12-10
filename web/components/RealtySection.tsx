import Link from 'next/link';
import { ArrowDownLeft, Plus } from 'lucide-react';
import { ListingOverlayCard } from '@/components/ListingOverlayCard';
import type { Lang } from '@/lib/i18n';
import type { RealtySectionData } from '@/lib/home';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';

export function RealtySection({
  t,
  lang,
  data,
}: {
  t: WebLocale;
  lang: Lang;
  data: RealtySectionData;
}) {
  const sectionHref = withLang(data.href, lang);
  const cards = [...data.cards];
  while (cards.length < 4) {
    cards.push({
      id: -cards.length - 1,
      href: data.href,
      title: '',
      priceLabel: '',
      city: '',
      imageUrl: null,
      timeAgo: '',
    });
  }

  return (
    <section className="mt-8 sm:mt-11">
      <div className="mb-2.5 flex items-end justify-between gap-3 sm:mb-3.5">
        <h2 className="text-[22px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[28px]">
          {t.categories.realty}
        </h2>
        <Link
          href={sectionHref}
          className="inline-flex items-center gap-0.5 text-[13px] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
        >
          {t.viewAll}
          <ArrowDownLeft size={12} className="text-current" aria-hidden />
        </Link>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
        <Link
          href={sectionHref}
          className="relative min-h-[220px] overflow-hidden rounded-[20px] bg-[var(--tg-header)] sm:min-h-[280px] sm:rounded-[22px] lg:min-h-[360px]"
        >
          {data.heroImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.heroImageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#3F5331] to-[#1a1a1a]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 md:p-6">
            <h3 className="text-[24px] font-bold text-white sm:text-[26px] md:text-[30px]">
              {t.categories.realty}
            </h3>
            <p className="mt-1.5 max-w-md text-[13px] leading-snug text-white/85 sm:text-[14px]">
              {t.realtySubtitle}
            </p>
            <span className="tg-btn-lime mt-3 h-9 px-3.5 text-[12px] sm:mt-4">
              <span className="text-[var(--tg-ink)]">{t.viewAll}</span>
              <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
            </span>
          </div>
        </Link>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {cards.slice(0, 4).map((card, index) =>
            card.id > 0 ? (
              <ListingOverlayCard key={card.id} card={card} className="aspect-square" />
            ) : (
              <Link
                key={`empty-${index}`}
                href={sectionHref}
                className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[#eceee8]"
              >
                <span className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[var(--tg-ink)] shadow-sm sm:right-3 sm:top-3">
                  <Plus size={16} />
                </span>
              </Link>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
