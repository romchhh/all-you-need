import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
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
  const cards = data.cards.filter((card) => card.id > 0).slice(0, 4);

  return (
    <section className="mt-8 sm:mt-11">
      <div className="mb-2.5 flex items-end justify-between gap-3 sm:mb-3.5">
        <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
          {t.categories.realty}
        </h2>
        <Link
          href={sectionHref}
          className="inline-flex items-center gap-0.5 text-[14px] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
        >
          {t.viewAll}
          <ArrowDownLeft size={13} className="text-current" aria-hidden />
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
            <h3 className="text-[28px] font-bold text-white sm:text-[30px] md:text-[34px]">
              {t.categories.realty}
            </h3>
            <p className="mt-1.5 max-w-md text-[14px] leading-snug text-white/85 sm:text-[15px]">
              {t.realtySubtitle}
            </p>
            <span className="tg-btn-lime mt-3 h-9 px-3.5 text-[13px] sm:mt-4">
              <span className="text-[var(--tg-ink)]">{t.viewAll}</span>
              <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
            </span>
          </div>
        </Link>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {cards.length === 0 ? (
            <Link
              href={sectionHref}
              className="col-span-2 flex min-h-[180px] items-center justify-center rounded-2xl border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)] px-4 text-center text-[13px] text-[var(--tg-muted)]"
            >
              {lang === 'uk' ? 'Поки немає оголошень нерухомості' : 'Пока нет объявлений недвижимости'}
            </Link>
          ) : (
            cards.map((card) => (
              <ListingOverlayCard key={card.id} card={card} className="aspect-square" />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
