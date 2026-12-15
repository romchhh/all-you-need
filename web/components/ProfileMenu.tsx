import Link from 'next/link';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  Heart,
  HelpCircle,
  Shield,
} from 'lucide-react';
import { withLang } from '@/lib/locale-path';

export function ProfileMenu({
  lang,
  favoritesCount,
  hasBusiness,
}: {
  lang: string;
  favoritesCount: number;
  hasBusiness: boolean;
}) {
  const uk = lang === 'uk';

  const rows: Array<{
    href: string;
    label: string;
    hint?: string;
    icon: typeof Heart;
    emphasize?: boolean;
  }> = [
    {
      href: withLang('/profile/analytics', lang),
      label: uk ? 'Аналітика' : 'Аналитика',
      hint: uk ? 'Перегляди та ефективність' : 'Просмотры и эффективность',
      icon: BarChart3,
      emphasize: true,
    },
    {
      href: withLang('/subscriptions', lang),
      label: uk ? 'Підписки на міста' : 'Подписки на города',
      hint: uk ? 'Сповіщення про нові оголошення' : 'Уведомления о новых объявлениях',
      icon: Bell,
      emphasize: true,
    },
    {
      href: withLang('/favorites', lang),
      label: uk ? 'Обране' : 'Избранное',
      hint: favoritesCount > 0 ? String(favoritesCount) : undefined,
      icon: Heart,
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
      icon: Building2,
    },
    {
      href: withLang('/help', lang),
      label: uk ? 'Допомога' : 'Помощь',
      icon: HelpCircle,
    },
    {
      href: withLang('/privacy', lang),
      label: uk ? 'Політика конфіденційності' : 'Политика конфиденциальности',
      icon: Shield,
    },
  ];

  return (
    <section className="mt-5 space-y-2.5">
      <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tg-muted)]">
        {uk ? 'Меню' : 'Меню'}
      </p>
      {rows.map((row) => {
        const Icon = row.icon;
        return (
          <Link
            key={row.href}
            href={row.href}
            className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-colors ${
              row.emphasize
                ? 'border-[#3F5331]/18 bg-white shadow-[0_8px_24px_rgba(30,32,29,0.05)] hover:bg-[#E8F0E0]/45'
                : 'border-[var(--tg-border)] bg-white hover:bg-[var(--tg-surface)]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  row.emphasize
                    ? 'bg-[#E8F0E0] text-[#3F5331]'
                    : 'bg-[var(--tg-surface)] text-[var(--tg-olive)]'
                }`}
              >
                <Icon size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-[var(--tg-ink)]">
                  {row.label}
                </span>
                {row.hint ? (
                  <span className="mt-0.5 block truncate text-[12px] text-[var(--tg-muted)]">
                    {row.hint}
                  </span>
                ) : null}
              </span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-[var(--tg-muted)]" />
          </Link>
        );
      })}
    </section>
  );
}
