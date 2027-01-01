'use client';

import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

type NavItem = {
  href: string;
  label: string;
  badgeKey?: 'moderation' | 'parser' | 'web' | 'miniApp' | 'channel' | 'businesses';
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
    title: 'Користувачі',
    items: [{ href: '/admin/users', label: 'Користувачі', match: 'prefix' }],
  },
  {
    title: 'Модерація оголошень',
    items: [
      { href: '/admin/listings/moderation', label: 'Черга', badgeKey: 'moderation', match: 'exact' },
      {
        href: '/admin/businesses/moderation',
        label: 'Бізнеси',
        badgeKey: 'businesses',
        match: 'prefix',
      },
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
      { href: '/admin/listings?source=marketplace', label: 'Оголошення МП', match: 'query' },
      { href: '/admin/listings/import', label: 'Імпорт', match: 'prefix' },
    ],
  },
  {
    title: 'Парсер',
    items: [
      { href: '/admin/parser/queue', label: 'Черга парсера', badgeKey: 'parser', match: 'prefix' },
      { href: '/admin/listings?source=parser', label: 'Оголошення парсера', match: 'query' },
    ],
  },
  {
    title: 'Система',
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
          businesses: Number(d.businesses || 0),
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
      <div className="border-b border-[#EAEAEA] px-5 py-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#787774]">
          TradeGround
        </p>
        <h1 className="mt-1 text-[15px] font-semibold tracking-tight text-[#1A1A1A]">Адмінка</h1>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#787774]">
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
                    className={`flex items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[#1A1A1A] text-white'
                        : 'text-[#2F3437] hover:bg-[#F0EFEC]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {badge != null && badge > 0 ? (
                      <span
                        className={`ml-2 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-[#FDEBEC] text-[#9F2F2D]'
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

      <div className="border-t border-[#EAEAEA] p-3">
        <button
          type="button"
          onClick={() => void logout()}
          className="flex w-full items-center justify-center rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-[13px] font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
        >
          Вийти
        </button>
      </div>
    </>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed left-3 top-3 z-50 inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#EAEAEA] bg-white text-[#1A1A1A] lg:hidden"
        aria-label="Меню"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          {open ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          )}
        </svg>
      </button>

      {/* Desktop: sticky column in flex shell — no fixed + ml overflow */}
      <aside className="admin-sidebar sticky top-0 z-20 hidden h-full w-56 shrink-0 flex-col border-r border-[#EAEAEA] bg-white lg:flex">
        {nav}
      </aside>

      {/* Mobile drawer */}
      <aside
        className={`admin-sidebar fixed left-0 top-0 z-40 flex h-full w-[min(280px,86vw)] flex-col border-r border-[#EAEAEA] bg-white transition-transform duration-200 lg:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {nav}
      </aside>

      {open ? (
        <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />
      ) : null}
    </>
  );
}
