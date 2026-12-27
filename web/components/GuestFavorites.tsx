'use client';

import { useEffect, useState } from 'react';
import { ListingCard } from '@/components/ListingCard';
import { EmptyState } from '@/components/EmptyState';
import { readGuestFavorites } from '@/lib/guest-favorites';
import { listingsCountLabel } from '@/lib/catalog-filters';
import type { WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';
import Link from 'next/link';

export function GuestFavorites({ lang }: { lang: 'ru' | 'uk' }) {
  const uk = lang === 'uk';
  const [cards, setCards] = useState<WebListingCard[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const ids = readGuestFavorites();
    if (!ids.length) {
      setReady(true);
      return;
    }
    void fetch(`/api/listings?ids=${ids.join(',')}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('favorites');
        return res.json();
      })
      .then((data) => {
        const next = Array.isArray(data.cards) ? (data.cards as WebListingCard[]) : [];
        setCards(next.map((card) => ({ ...card, favorited: true })));
      })
      .catch(() => {
        setCards([]);
        setError(uk ? 'Не вдалося завантажити обране' : 'Не удалось загрузить избранное');
      })
      .finally(() => setReady(true));
  }, [uk]);

  if (!ready) {
    return (
      <p className="mt-8 text-[14px] text-[var(--tg-muted)]">
        {uk ? 'Завантажуємо обране…' : 'Загружаем избранное…'}
      </p>
    );
  }

  return (
    <div>
      {error ? <p className="mt-2 text-[13px] text-red-600">{error}</p> : null}
      <p className="mt-2 text-[14px] text-[var(--tg-muted)]">{listingsCountLabel(cards.length, lang)}</p>
      {cards.some((card) => card.status && card.status !== 'active' && card.status !== 'approved') ? (
        <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
          {uk
            ? 'Деякі оголошення вже неактивні — вони лишаються в списку зі статусом.'
            : 'Некоторые объявления уже неактивны — они остаются в списке со статусом.'}
        </p>
      ) : null}
      {cards.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title={uk ? 'Поки немає обраного' : 'Пока нет избранного'}
            hint={
              uk
                ? 'Натискайте сердечко на картці. Після входу обране збережеться в акаунті.'
                : 'Нажимайте сердечко на карточке. После входа избранное сохранится в аккаунте.'
            }
            href={withLang('/', lang)}
            cta={uk ? 'Дивитись оголошення' : 'Смотреть объявления'}
          />
          <p className="mt-4 text-center text-[13px] text-[var(--tg-muted)]">
            <Link
              href={`${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/favorites', lang))}`}
              className="font-semibold text-[var(--tg-olive)] hover:underline"
            >
              {uk ? 'Увійти, щоб зберегти обране' : 'Войти, чтобы сохранить избранное'}
            </Link>
          </p>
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
