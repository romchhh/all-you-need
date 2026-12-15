'use client';

import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

type NavItem = {
  href: string;
  label: string;
  badgeKey?: 'moderation' | 'parser' | 'web' | 'miniApp' | 'channel';
  match?: 'exact' | 'prefix' | 'query';
};

type NavSection = {
  title: string;
  items: NavItem[];
};

const SECTIONS: NavSection[] = [
  {
    title: 'Огляд',
    items: [
      { href: '/admin', label: 'Дашборд', match: 'exact' },
      { href: '/admin/analytics', label: 'Аналітика', match: 'prefix' },
      { href: '/admin/monitoring', label: 'Моніторинг', match: 'prefix' },
    ],
  },
  {
    title: 'Модерація',
    items: [
      { href: '/admin/listings/moderation', label: 'Черга', badgeKey: 'moderation', match: 'exact' },
      { href: '/admin/listings/moderation/marketplace?via=web', label: 'З сайту', badgeKey: 'web', match: 'query' },
      {
        href: '/admin/listings/moderation/marketplace?via=mini_app',
        label: 'Mini App',
        badgeKey: 'miniApp',
        match: 'query',
      },
      {
        href: '/admin/listings/moderation/telegram',
        label: 'Канал / бот',
        badgeKey: 'channel',
        match: 'prefix',
      },
      { href: '/admin/parser/queue', label: 'Парсер', badgeKey: 'parser', match: 'prefix' },
    ],
  },
  {
    title: 'Каталог',
    items: [
      { href: '/admin/listings?source=marketplace', label: 'Оголошення МП', match: 'query' },
      { href: '/admin/listings/import', label: 'Імпорт', match: 'prefix' },
      { href: '/admin/users', label: 'Користувачі', match: 'prefix' },
    ],
  },
  {
    title: 'Гроші та система',
    items: [
      { href: '/admin/finances', label: 'Фінанси', match: 'prefix' },
      { href: '/admin/testing', label: 'Тестування', match: 'prefix' },
      { href: '/admin/settings', label: 'Налаштування', match: 'prefix' },
    ],
  },
];

function isActive(
  pathname: string,
  searchParams: URLSearchParams | null,
  item: NavItem,
): boolean {
  const [path, query = ''] = item.href.split('?');

  if (item.match === 'exact') {
    return pathname === path;
  }

  if (item.match === 'query') {
    if (pathname !== path) return false;
    const want = new URLSearchParams(query);
    for (const [k, v] of want.entries()) {
      if (searchParams?.get(k) !== v) return false;
    }
    return true;
  }

  return pathname === path || pathname.startsWith(`${path}/`);
}

export default function AdminSidebar() {
  const pathname = usePathname() || '';
  const searchParams = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [badges, setBadges] = useState<Record<string, number>>({});

  useEffect(() => {
    setOpen(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    fetch('/api/admin/moderation/summary')
      .then((r) => r.json())
      .then((d) => {
        setBadges((prev) => ({
          ...prev,
          moderation: Number(d.total || 0),
          web: Number(d.web || 0),
          miniApp: Number(d.miniApp || 0),
          channel: Number(d.channel || 0),
        }));
      })
      .catch(() => {});

    fetch('/api/admin/parser/queue', { method: 'POST' })
      .then((r) => r.json())
      .then((d) => {
        const n = Number(d.pending_manual ?? d.pendingManual ?? 0);
        if (Number.isFinite(n)) {
          setBadges((prev) => ({ ...prev, parser: n }));
        }
      })
      .catch(() => {});
  }, [pathname]);

  async function logout() {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.push('/admin/login');
  }

  const nav = (
    <>
      <div className="border-b border-white/10 px-5 py-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8E06A]">
          TradeGround
        </p>
        <h1 className="mt-1 text-[17px] font-bold tracking-tight">Адмінка</h1>
        <p className="mt-1 text-[11px] text-white/50">Сайт · Mini App · Бот · Парсер</p>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(pathname, searchParams, item);
                const badge = item.badgeKey ? badges[item.badgeKey] : null;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[#C8E06A] text-[#1E201D]'
                        : 'text-white/75 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {badge != null && badge > 0 ? (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active ? 'bg-[#1E201D]/15 text-[#1E201D]' : 'bg-red-500 text-white'
                        }`}
                      >
                        {badge > 99 ? '99+' : badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={() => void logout()}
          className="flex w-full items-center justify-center rounded-xl bg-white/5 px-3 py-2.5 text-[13px] font-semibold text-white/80 hover:bg-white/10 hover:text-white"
        >
          Вийти
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile menu button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed left-3 top-3 z-50 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E201D] text-[#EFF4E7] shadow-lg lg:hidden"
        aria-label="Меню"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          {open ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          )}
        </svg>
      </button>

      {/* Desktop sidebar — always visible */}
      <aside className="admin-sidebar fixed left-0 top-0 z-40 hidden h-full w-[260px] flex-col bg-[#1E201D] text-[#EFF4E7] lg:flex">
        {nav}
      </aside>

      {/* Mobile drawer */}
      <aside
        className={`admin-sidebar fixed left-0 top-0 z-40 flex h-full w-[280px] flex-col bg-[#1E201D] text-[#EFF4E7] shadow-2xl transition-transform duration-300 lg:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {nav}
      </aside>

      {open ? (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />
      ) : null}
    </>
  );
}
