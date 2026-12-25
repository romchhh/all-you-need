import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
import { withLang } from '@/lib/locale-path';

export function ProfileMenu({
  lang,
  favoritesCount,
  hasBusiness,
  publicSellerHref,
}: {
  lang: string;
  favoritesCount: number;
  hasBusiness: boolean;
  publicSellerHref?: string;
}) {
  const uk = lang === 'uk';

  const rows: Array<{ href: string; label: string; hint?: string }> = [
    {
      href: withLang('/subscriptions', lang),
      label: uk ? 'Підписки' : 'Подписки',
      hint: uk ? 'Міста, пошук і бізнеси' : 'Города, поиск и бизнесы',
    },
    {
      href: withLang('/profile/notifications', lang),
      label: uk ? 'Сповіщення' : 'Уведомления',
      hint: uk ? 'Модерація, терміни, відгуки' : 'Модерация, сроки, отзывы',
    },
    {
      href: withLang('/referral', lang),
      label: uk ? 'Реферальна програма' : 'Реферальная программа',
    },
    {
      href: withLang('/favorites', lang),
      label: uk ? 'Обране' : 'Избранное',
      hint: favoritesCount > 0 ? String(favoritesCount) : undefined,
    },
    {
      href: withLang('/profile/analytics', lang),
      label: uk ? 'Аналітика' : 'Аналитика',
    },
    {
      href: withLang('/business/edit', lang),
      label: uk ? 'Бізнес-профіль' : 'Бизнес-профиль',
      hint: hasBusiness
        ? uk
          ? 'Керувати кабінетом'
          : 'Управлять кабинетом'
        : uk
          ? 'Створити або підключити'
          : 'Создать или подключить',
    },
    ...(publicSellerHref
      ? [{ href: publicSellerHref, label: uk ? 'Як бачать інші' : 'Как видят другие' }]
      : []),
    {
      href: withLang('/help', lang),
      label: uk ? 'Допомога' : 'Помощь',
    },
  ];

  return (
    <section className="mt-2">
      <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)]">
        {uk ? 'Кабінет' : 'Кабинет'}
      </h2>
      <div className="mt-3 divide-y divide-[var(--tg-border)] border-y border-[var(--tg-border)]">
        {rows.map((row) => (
          <Link
            key={row.href}
            href={row.href}
            className="flex items-center justify-between gap-3 py-3.5 text-[var(--tg-ink)] hover:opacity-70"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold">{row.label}</span>
              {row.hint ? (
                <span className="mt-0.5 block truncate text-[12px] text-[var(--tg-muted)]">{row.hint}</span>
              ) : null}
            </span>
            <ArrowDownLeft size={14} className="shrink-0" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}
