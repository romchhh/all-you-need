import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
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

  const rows: Array<{ href: string; label: string; hint?: string; emphasize?: boolean }> = [
    {
      href: withLang('/subscriptions', lang),
      label: uk ? 'Підписки' : 'Подписки',
      hint: uk ? 'Міста, пошук і бізнеси' : 'Города, поиск и бизнесы',
      emphasize: true,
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
    {
      href: withLang('/privacy', lang),
      label: uk ? 'Політика конфіденційності' : 'Политика конфиденциальности',
    },
  ];

  return (
    <section className="mt-6 space-y-2.5 border-t border-[var(--tg-border)] pt-5">
      {rows.map((row) => (
        <Link
          key={row.href}
          href={row.href}
          className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-colors ${
            row.emphasize
              ? 'border-[var(--tg-olive)]/20 bg-white hover:bg-[var(--tg-lime-soft)]/60'
              : 'border-[var(--tg-border)] bg-transparent hover:bg-[var(--tg-surface)]'
          }`}
        >
          <span className="min-w-0 text-left">
            <span className="block text-sm font-semibold text-[var(--tg-ink)]">{row.label}</span>
            {row.hint ? (
              <span className="mt-0.5 block truncate text-xs text-[var(--tg-muted)]">{row.hint}</span>
            ) : null}
          </span>
          <ChevronRight size={18} className="shrink-0 text-[var(--tg-muted)]" />
        </Link>
      ))}
    </section>
  );
}
