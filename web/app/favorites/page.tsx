import type { Metadata } from 'next';
import Link from 'next/link';
import { ListingCard } from '@/components/ListingCard';
import { EmptyState } from '@/components/EmptyState';
import { GuestFavorites } from '@/components/GuestFavorites';
import { requireSessionUserId } from '@/lib/session-user';
import { listFavoriteCards } from '@/lib/favorites';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';
import { listingsCountLabel } from '@/lib/catalog-filters';

type PageProps = {
  searchParams?: Promise<{ lang?: string; city?: string }> | { lang?: string; city?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  return pageMetadata({
    title: lang === 'uk' ? 'Обране' : 'Избранное',
    description:
      lang === 'uk' ? 'Обрані оголошення TradeGround' : 'Избранные объявления TradeGround',
    path: '/favorites',
    noIndex: true,
    lang,
  });
}

export default async function FavoritesPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const userId = await requireSessionUserId();
  const cards = userId != null ? await listFavoriteCards(userId, lang) : [];

  return (
    <div className="tg-container py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[32px]">
            {t.favorites}
          </h1>
          {userId != null ? (
            <>
              <p className="mt-2 text-[14px] text-[var(--tg-muted)]">
                {listingsCountLabel(cards.length, lang)}
              </p>
              {cards.some((card) => card.status && card.status !== 'active' && card.status !== 'approved') ? (
                <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
                  {lang === 'uk'
                    ? 'Деякі оголошення вже неактивні — вони лишаються в списку зі статусом.'
                    : 'Некоторые объявления уже неактивны — они остаются в списке со статусом.'}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
        <Link href={withLang('/', lang)} className="text-[13px] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]">
          {lang === 'uk' ? 'На головну' : 'На главную'}
        </Link>
      </div>

      {userId == null ? (
        <GuestFavorites lang={lang} />
      ) : cards.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title={t.noListings}
            hint={
              lang === 'uk'
                ? 'Додавайте оголошення в обране сердечком на картці.'
                : 'Добавляйте объявления в избранное сердечком на карточке.'
            }
            href={withLang('/', lang)}
            cta={lang === 'uk' ? 'Дивитись оголошення' : 'Смотреть объявления'}
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {cards.map((card) => (
            <ListingCard key={card.id} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
