'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import SimpleChart from '@/components/admin/SimpleChart';

interface Stats {
  users: {
    total: number;
    newToday: number;
    newWeek: number;
    newMonth: number;
    online: number;
    activeToday: number;
    activeYesterday: number;
    activeWeek: number;
  };
  listings: {
    total: number;
    newToday: number;
    newWeek: number;
    newMonth: number;
    byStatus: Record<string, number>;
  };
}

interface DetailedStats {
  charts: {
    newUsers: Array<{ date: string; count: number }>;
    newListings: Array<{ date: string; count: number }>;
    activeUsers: Array<{ date: string; count: number }>;
  };
  categories: Array<{ category: string; count: number }>;
  topListings: Array<{
    id: number;
    title: string;
    views: number;
    status: string;
    createdAt: string;
    seller: string;
  }>;
  topUsers: Array<{
    id: number;
    name: string;
    username: string | null;
    avatar: string | null;
    telegramId: string;
    listingsCount: number;
    totalViews: number;
  }>;
}

interface CityCount {
  city: string;
  count: number;
}

function StatCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: number | string;
  subtitle?: string;
}) {
  return (
    <div className="rounded-lg border border-[#EAEAEA] bg-white p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#787774]">{title}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-[#1A1A1A] tabular-nums">
        {value}
      </p>
      {subtitle ? <p className="mt-1 text-xs text-[#787774]">{subtitle}</p> : null}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">{children}</h2>;
}

function statusTone(status: string): string {
  if (status === 'active') return 'bg-[#EDF3EC] text-[#346538]';
  if (status === 'pending' || status === 'pending_moderation') return 'bg-[#FBF3DB] text-[#956400]';
  return 'bg-[#F0EFEC] text-[#787774]';
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    pending_moderation: 'На модерації',
    pending: 'На модерації',
    approved: 'Схвалені',
    active: 'Активні',
    sold: 'Продані',
    deactivated: 'Зняті',
    rejected: 'Відхилені',
    expired: 'Прострочені',
    hidden: 'Приховані',
  };
  return map[status] || status;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [detailedStats, setDetailedStats] = useState<DetailedStats | null>(null);
  const [listingsByCity, setListingsByCity] = useState<CityCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void fetchStats();
    void fetchDetailedStats();
    void fetchListingsByCity();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/admin/stats');
      if (response.ok) {
        setStats(await response.json());
      } else if (response.status === 401) {
        router.push('/admin/login');
      } else {
        const body = await response.json().catch(() => ({}));
        setError(body.error || 'Помилка завантаження статистики');
      }
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  const fetchDetailedStats = async () => {
    try {
      const response = await fetch('/api/admin/stats/detailed');
      if (response.ok) setDetailedStats(await response.json());
    } catch {
      // optional
    }
  };

  const fetchListingsByCity = async () => {
    try {
      const response = await fetch('/api/admin/stats/listings-by-city');
      if (response.ok) {
        const data = await response.json();
        setListingsByCity(data.cities || []);
      }
    } catch {
      // optional
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
        {error}
      </div>
    );
  }

  if (!stats) return null;

  const pendingCount =
    Number(stats.listings.byStatus.pending_moderation || 0) +
    Number(stats.listings.byStatus.pending || 0);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">
          TradeGround
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A] sm:text-[28px]">
          Дашборд
        </h1>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          href="/admin/listings/moderation"
          className="rounded-lg border border-[#EAEAEA] bg-white p-4 transition-colors hover:bg-[#FAFAF9]"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#787774]">
            Модерація оголошень
          </p>
          <p className="mt-1 text-base font-semibold text-[#1A1A1A]">Черга перевірок</p>
          <p className="mt-1 text-xs text-[#787774]">Очікує: {pendingCount}</p>
        </Link>
        <Link
          href="/admin/listings?source=marketplace"
          className="rounded-lg border border-[#EAEAEA] bg-white p-4 transition-colors hover:bg-[#FAFAF9]"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#787774]">
            Каталог
          </p>
          <p className="mt-1 text-base font-semibold text-[#1A1A1A]">Оголошення</p>
          <p className="mt-1 text-xs text-[#787774]">Усього: {stats.listings.total}</p>
        </Link>
        <Link
          href="/admin/finances"
          className="rounded-lg border border-[#EAEAEA] bg-white p-4 transition-colors hover:bg-[#FAFAF9]"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#787774]">
            Фінанси
          </p>
          <p className="mt-1 text-base font-semibold text-[#1A1A1A]">Платежі</p>
          <p className="mt-1 text-xs text-[#787774]">Баланси та пакети</p>
        </Link>
      </div>

      <section>
        <SectionTitle>Користувачі</SectionTitle>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard title="Усього" value={stats.users.total.toLocaleString()} />
          <StatCard title="Онлайн" value={stats.users.online.toLocaleString()} subtitle="1 година" />
          <StatCard title="Сьогодні" value={stats.users.newToday.toLocaleString()} />
          <StatCard title="Тиждень" value={stats.users.newWeek.toLocaleString()} />
          <StatCard title="Місяць" value={stats.users.newMonth.toLocaleString()} />
          <StatCard title="Активні сьогодні" value={stats.users.activeToday.toLocaleString()} />
          <StatCard title="Активні вчора" value={stats.users.activeYesterday.toLocaleString()} />
          <StatCard title="Активні тиждень" value={stats.users.activeWeek.toLocaleString()} />
        </div>
      </section>

      <section>
        <SectionTitle>Оголошення</SectionTitle>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard title="Усього" value={stats.listings.total.toLocaleString()} />
          <StatCard title="Сьогодні" value={stats.listings.newToday.toLocaleString()} />
          <StatCard title="Тиждень" value={stats.listings.newWeek.toLocaleString()} />
          <StatCard title="Місяць" value={stats.listings.newMonth.toLocaleString()} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {Object.entries(stats.listings.byStatus).map(([status, count]) => (
            <button
              key={status}
              type="button"
              onClick={() => router.push(`/admin/listings?source=marketplace&status=${status}`)}
              className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-3 text-left transition-colors hover:bg-[#FAFAF9]"
            >
              <p className="truncate text-xs text-[#787774]">{statusLabel(status)}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[#1A1A1A]">
                {Number(count).toLocaleString()}
              </p>
            </button>
          ))}
        </div>
      </section>

      {listingsByCity.length > 0 ? (
        <section>
          <SectionTitle>Міста (топ 20)</SectionTitle>
          <div className="admin-table-wrap rounded-lg border border-[#EAEAEA] bg-white">
            <table>
              <thead>
                <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-3 py-2.5 font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">Місто</th>
                  <th className="px-3 py-2.5 text-right font-medium">Оголошень</th>
                </tr>
              </thead>
              <tbody>
                {listingsByCity.map((row, idx) => (
                  <tr key={row.city} className="border-b border-[#F0EFEC] last:border-0">
                    <td className="px-3 py-2 text-sm text-[#787774]">{idx + 1}</td>
                    <td className="px-3 py-2 text-sm text-[#1A1A1A]">{row.city}</td>
                    <td className="px-3 py-2 text-right text-sm font-medium tabular-nums text-[#1A1A1A]">
                      {row.count.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {detailedStats ? (
        <section>
          <SectionTitle>Активність (30 днів)</SectionTitle>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <SimpleChart data={detailedStats.charts.newUsers} title="Нові користувачі" color="#1A1A1A" />
            <SimpleChart
              data={detailedStats.charts.newListings}
              title="Нові оголошення"
              color="#1A1A1A"
            />
            <SimpleChart
              data={detailedStats.charts.activeUsers}
              title="Активні користувачі"
              color="#1A1A1A"
            />
          </div>
        </section>
      ) : null}

      {detailedStats && detailedStats.categories.length > 0 ? (
        <section>
          <SectionTitle>Категорії</SectionTitle>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {detailedStats.categories.map((item) => (
              <div
                key={item.category}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#EAEAEA] bg-white px-3 py-2.5"
              >
                <span className="truncate text-sm text-[#1A1A1A]">{item.category}</span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-[#1A1A1A]">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {detailedStats && detailedStats.topListings.length > 0 ? (
        <section>
          <SectionTitle>Топ оголошення</SectionTitle>
          <div className="admin-table-wrap hidden rounded-lg border border-[#EAEAEA] bg-white lg:block">
            <table>
              <thead>
                <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-3 py-2.5 font-medium">Назва</th>
                  <th className="px-3 py-2.5 font-medium">Продавець</th>
                  <th className="px-3 py-2.5 font-medium">Перегляди</th>
                  <th className="px-3 py-2.5 font-medium">Статус</th>
                  <th className="px-3 py-2.5 font-medium" />
                </tr>
              </thead>
              <tbody>
                {detailedStats.topListings.map((listing) => (
                  <tr key={listing.id} className="border-b border-[#F0EFEC] last:border-0">
                    <td className="max-w-[220px] truncate px-3 py-2.5 text-sm text-[#1A1A1A]">
                      {listing.title}
                    </td>
                    <td className="max-w-[140px] truncate px-3 py-2.5 text-sm text-[#787774]">
                      {listing.seller}
                    </td>
                    <td className="px-3 py-2.5 text-sm tabular-nums text-[#1A1A1A]">
                      {listing.views.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(listing.status)}`}
                      >
                        {listing.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => router.push(`/admin/listings/${listing.id}`)}
                        className="text-xs font-medium text-[#1A1A1A] underline-offset-2 hover:underline"
                      >
                        Відкрити
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 lg:hidden">
            {detailedStats.topListings.map((listing) => (
              <div key={listing.id} className="rounded-lg border border-[#EAEAEA] bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-[#1A1A1A]">{listing.title}</p>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(listing.status)}`}
                  >
                    {listing.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#787774]">
                  {listing.seller} · {listing.views.toLocaleString()} переглядів
                </p>
                <button
                  type="button"
                  onClick={() => router.push(`/admin/listings/${listing.id}`)}
                  className="mt-3 w-full rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
                >
                  Відкрити
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {detailedStats && detailedStats.topUsers.length > 0 ? (
        <section>
          <SectionTitle>Топ користувачі</SectionTitle>
          <div className="admin-table-wrap hidden rounded-lg border border-[#EAEAEA] bg-white lg:block">
            <table>
              <thead>
                <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-3 py-2.5 font-medium">Користувач</th>
                  <th className="px-3 py-2.5 font-medium">Оголошень</th>
                  <th className="px-3 py-2.5 font-medium">Переглядів</th>
                  <th className="px-3 py-2.5 font-medium" />
                </tr>
              </thead>
              <tbody>
                {detailedStats.topUsers.map((user) => (
                  <tr key={user.id} className="border-b border-[#F0EFEC] last:border-0">
                    <td className="px-3 py-2.5 text-sm text-[#1A1A1A]">
                      <span className="font-medium">{user.name}</span>
                      {user.username ? (
                        <span className="ml-2 text-[#787774]">@{user.username}</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-sm tabular-nums text-[#1A1A1A]">
                      {user.listingsCount}
                    </td>
                    <td className="px-3 py-2.5 text-sm tabular-nums text-[#1A1A1A]">
                      {user.totalViews.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => router.push(`/admin/users/${user.id}`)}
                        className="text-xs font-medium text-[#1A1A1A] underline-offset-2 hover:underline"
                      >
                        Відкрити
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 lg:hidden">
            {detailedStats.topUsers.map((user) => (
              <div key={user.id} className="rounded-lg border border-[#EAEAEA] bg-white p-3">
                <p className="text-sm font-medium text-[#1A1A1A]">{user.name}</p>
                {user.username ? (
                  <p className="text-xs text-[#787774]">@{user.username}</p>
                ) : null}
                <p className="mt-1 text-xs text-[#787774]">
                  {user.listingsCount} оголошень · {user.totalViews.toLocaleString()} переглядів
                </p>
                <button
                  type="button"
                  onClick={() => router.push(`/admin/users/${user.id}`)}
                  className="mt-3 w-full rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
                >
                  Відкрити
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
