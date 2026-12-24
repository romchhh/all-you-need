'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Home, LayoutGrid, Plus, User } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';

function barePath(pathname: string): string {
  if (pathname === '/uk' || pathname.startsWith('/uk/')) {
    return pathname === '/uk' ? '/' : pathname.slice(3);
  }
  return pathname;
}

export function MobileBottomNav({
  lang,
  t,
  signedIn,
  onOpenCategories,
}: {
  lang: Lang;
  t: WebLocale;
  signedIn: boolean;
  onOpenCategories: () => void;
}) {
  const pathname = usePathname() || '/';
  const path = barePath(pathname);
  const hide =
    path.startsWith('/listing/') ||
    path.startsWith('/sell/new') ||
    /^\/sell\/\d+/.test(path) ||
    path.startsWith('/sell/channel') ||
    path.startsWith('/business/edit') ||
    path.startsWith('/business/new') ||
    path.startsWith('/login') ||
    path.startsWith('/payment') ||
    path.startsWith('/profile/edit');

  if (hide) return null;

  const items = [
    { href: withLang('/', lang), label: lang === 'uk' ? 'Головна' : 'Главная', icon: Home, active: path === '/' },
    {
      href: withLang('/categories', lang),
      label: t.allCategories,
      icon: LayoutGrid,
      active: path.startsWith('/categories') || path.startsWith('/c/'),
      onClick: onOpenCategories,
    },
    {
      href: signedIn
        ? withLang('/sell', lang)
        : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/sell', lang))}`,
      label: lang === 'uk' ? 'Додати' : 'Добавить',
      icon: Plus,
      active: path === '/sell' || path.startsWith('/sell/'),
      emphasize: true,
    },
    {
      href: withLang('/favorites', lang),
      label: t.favorites,
      icon: Heart,
      active: path.startsWith('/favorites'),
    },
    {
      href: signedIn
        ? withLang('/profile', lang)
        : `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(withLang('/profile', lang))}`,
      label: t.profile,
      icon: User,
      active: path.startsWith('/profile'),
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--tg-border)] bg-white/95 backdrop-blur-md safe-bottom md:hidden">
      <div className="grid grid-cols-5 px-1 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const className = `flex min-h-12 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
            item.active ? 'text-[var(--tg-olive)]' : 'text-[var(--tg-muted)]'
          }`;
          const inner = (
            <>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  item.emphasize ? 'bg-[var(--tg-lime)] text-[var(--tg-ink)]' : ''
                }`}
              >
                <Icon size={18} strokeWidth={item.active ? 2.2 : 1.8} />
              </span>
              <span className="max-w-[64px] truncate">{item.label}</span>
            </>
          );
          if (item.onClick) {
            return (
              <button key={item.label} type="button" onClick={item.onClick} className={className}>
                {inner}
              </button>
            );
          }
          return (
            <Link key={item.label} href={item.href} className={className}>
              {inner}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
