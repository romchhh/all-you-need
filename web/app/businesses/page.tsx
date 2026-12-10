import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, Star } from 'lucide-react';
import { getLocale, type Lang } from '@/lib/i18n';
import { listAllBusinesses } from '@/lib/home';
import { pageMetadata } from '@/lib/seo';
import { businessHref } from '@/lib/urls';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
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
  const t = getLocale(lang);
  const cards = await listAllBusinesses(lang, 60);

  return (
    <div className="tg-container py-8 sm:py-12">
      <div className="max-w-3xl">
        <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[36px]">
          {t.allBusinesses}
        </h1>
        <p className="mt-3 text-[15px] text-[var(--tg-muted)]">{t.businessesSubtitle}</p>
      </div>

      {cards.length === 0 ? (
        <p className="mt-10 text-[14px] text-[var(--tg-muted)]">{t.noListings}</p>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map((card) => (
            <Link
              key={card.id}
              href={withLang(businessHref(card.id, card.name), lang)}
              className="group"
            >
              <div className="relative">
                {card.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={card.coverUrl}
                    alt=""
                    className="h-[160px] w-full rounded-[20px] object-cover sm:h-[176px]"
                    loading="lazy"
                  />
                ) : (
                  <div className="h-[160px] w-full rounded-[20px] bg-gradient-to-br from-[var(--tg-olive)] to-[var(--tg-lime)] sm:h-[176px]" />
                )}
                <span className="absolute bottom-0 left-5 flex h-12 w-12 translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-[13px] font-semibold text-[var(--tg-lime)] ring-[3px] ring-white">
                  {card.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={card.logoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    card.initials
                  )}
                </span>
              </div>
              <div className="px-0.5 pt-8">
                <h2 className="truncate text-[16px] font-bold text-[var(--tg-ink)] group-hover:underline">
                  {card.name}
                </h2>
                <p className="mt-1 line-clamp-2 text-[13px] text-[var(--tg-muted)]">
                  {card.description || '—'}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                  <span className="inline-flex items-center gap-1 text-[var(--tg-ink)]">
                    <MapPin size={13} className="text-[var(--tg-muted)]" aria-hidden />
                    {card.city}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--tg-ink)]">
                    <Star
                      size={13}
                      className="fill-[var(--tg-star)] text-[var(--tg-star)]"
                      aria-hidden
                    />
                    <span className="font-medium">{card.rating.toFixed(1)}</span>
                    <span className="text-[var(--tg-muted)]">
                      ({card.reviewsCount} {t.reviews})
                    </span>
                  </span>
                </div>
              </div>
            </Link>
          ))}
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
