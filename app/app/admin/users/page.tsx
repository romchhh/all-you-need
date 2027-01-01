'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface User {
  id: number;
  telegramId: string;
  email?: string | null;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  avatar: string | null;
  balance: number;
  rating: number;
  reviewsCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastActiveAt: string | null;
  registrationChannel?: 'telegram' | 'web';
  authProviders?: string[];
  listingsCount: number;
  activeListingsCount: number;
}

type UsersChannel = 'all' | 'telegram' | 'web';

function formatAdminDateTime(value: string | null | undefined): string {
  if (!value) return 'Ніколи';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Ніколи';
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const fieldClass =
  'w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]';

export default function AdminUsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 50;

  const [channelFilter, setChannelFilter] = useState<UsersChannel>('all');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [activeFromFilter, setActiveFromFilter] = useState('');
  const [activeToFilter, setActiveToFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const trimmed = searchInput.trim();
    const delay = trimmed === '' ? 0 : 450;
    const id = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, delay);
    return () => clearTimeout(id);
  }, [searchInput]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (channelFilter !== 'all') params.set('channel', channelFilter);
      if (dateFromFilter) params.set('dateFrom', dateFromFilter);
      if (dateToFilter) params.set('dateTo', dateToFilter);
      if (activeFromFilter) params.set('activeFrom', activeFromFilter);
      if (activeToFilter) params.set('activeTo', activeToFilter);
      if (debouncedSearch) params.set('q', debouncedSearch);
      params.set('limit', limit.toString());
      params.set('offset', ((page - 1) * limit).toString());

      const response = await fetch(`/api/admin/users?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setUsers(data.users);
        setTotal(data.total);
      } else {
        setError('Помилка завантаження користувачів');
      }
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
  }, [page, channelFilter, dateFromFilter, dateToFilter, activeFromFilter, activeToFilter, debouncedSearch]);

  const handleApplyFilters = () => {
    setPage(1);
    void fetchUsers();
  };

  const handleResetFilters = () => {
    setChannelFilter('all');
    setDateFromFilter('');
    setDateToFilter('');
    setActiveFromFilter('');
    setActiveToFilter('');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  if (loading && users.length === 0) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  const tabs: { id: UsersChannel; label: string }[] = [
    { id: 'all', label: 'Усі' },
    { id: 'telegram', label: 'Telegram' },
    { id: 'web', label: 'Сайт' },
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">Користувачі</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Користувачі</h1>
        <p className="mt-1 text-sm text-[#787774]">Усього: {total.toLocaleString()}</p>
      </header>

      <div className="flex flex-wrap gap-1 rounded-lg border border-[#EAEAEA] bg-white p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setChannelFilter(tab.id);
              setPage(1);
            }}
            className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              channelFilter === tab.id
                ? 'bg-[#1A1A1A] text-white'
                : 'text-[#2F3437] hover:bg-[#F0EFEC]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-[#EAEAEA] bg-white p-4">
        <p className="mb-3 text-sm font-semibold text-[#1A1A1A]">Фільтри</p>
        <label className="mb-3 block">
          <span className="mb-1 block text-[11px] font-medium text-[#787774]">
            Пошук (username / телефон / Telegram ID)
          </span>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="@username, +380…, або фрагмент номера"
            className={fieldClass + ' max-w-xl'}
          />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Реєстрація від</span>
            <input
              type="date"
              value={dateFromFilter}
              onChange={(e) => setDateFromFilter(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Реєстрація до</span>
            <input
              type="date"
              value={dateToFilter}
              onChange={(e) => setDateToFilter(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Активність від</span>
            <input
              type="date"
              value={activeFromFilter}
              onChange={(e) => setActiveFromFilter(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Активність до</span>
            <input
              type="date"
              value={activeToFilter}
              onChange={(e) => setActiveToFilter(e.target.value)}
              className={fieldClass}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleApplyFilters}
            className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
          >
            Застосувати
          </button>
          <button
            type="button"
            onClick={handleResetFilters}
            className="rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
          >
            Скинути
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}

      <div className="admin-table-wrap hidden rounded-lg border border-[#EAEAEA] bg-white lg:block">
        <table>
          <thead>
            <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
              <th className="px-3 py-2.5 font-medium">ID</th>
              <th className="px-3 py-2.5 font-medium">Користувач</th>
              <th className="px-3 py-2.5 font-medium">Канал</th>
              <th className="px-3 py-2.5 font-medium">Telegram / email</th>
              <th className="px-3 py-2.5 font-medium">Рейтинг</th>
              <th className="px-3 py-2.5 font-medium">Оголошень</th>
              <th className="px-3 py-2.5 font-medium">Реєстрація</th>
              <th className="px-3 py-2.5 font-medium">Захід</th>
              <th className="px-3 py-2.5 font-medium" />
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-sm text-[#787774]">
                  Користувачів за цими фільтрами немає
                </td>
              </tr>
            ) : null}
            {users.map((user) => (
              <tr key={user.id} className="border-b border-[#F0EFEC] last:border-0">
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#787774]">{user.id}</td>
                <td className="px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt=""
                        className="h-8 w-8 shrink-0 rounded-md object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F0EFEC] text-xs font-medium text-[#787774]">
                        {user.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1A1A1A]">{user.fullName}</p>
                      {user.username ? (
                        <p className="truncate text-xs text-[#787774]">@{user.username}</p>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium ${
                      user.registrationChannel === 'web'
                        ? 'bg-[#EDF3EC] text-[#346538]'
                        : 'bg-[#E1F3FE] text-[#1F6C9F]'
                    }`}
                  >
                    {user.registrationChannel === 'web' ? 'Сайт' : 'Telegram'}
                  </span>
                </td>
                <td className="max-w-[140px] truncate px-3 py-2.5 text-sm tabular-nums text-[#787774]">
                  {user.telegramId || user.email || '—'}
                </td>
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#1A1A1A]">
                  {Number(user.rating || 0).toFixed(1)} ({user.reviewsCount || 0})
                </td>
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#1A1A1A]">
                  {user.activeListingsCount} / {user.listingsCount}
                </td>
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#787774]">
                  {new Date(user.createdAt).toLocaleDateString('uk-UA')}
                </td>
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#787774]">
                  {formatAdminDateTime(user.lastActiveAt)}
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
        {users.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#EAEAEA] bg-white px-4 py-8 text-center text-sm text-[#787774]">
            Користувачів за цими фільтрами немає
          </p>
        ) : null}
        {users.map((user) => (
          <div key={user.id} className="rounded-lg border border-[#EAEAEA] bg-white p-3">
            <div className="flex items-start gap-3">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-md object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#F0EFEC] text-sm font-medium text-[#787774]">
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs tabular-nums text-[#787774]">#{user.id}</p>
                <p className="text-sm font-medium text-[#1A1A1A]">{user.fullName}</p>
                {user.username ? <p className="text-xs text-[#787774]">@{user.username}</p> : null}
                <p className="mt-1 text-xs text-[#787774]">
                  {user.registrationChannel === 'web' ? 'Сайт' : 'Telegram'} ·{' '}
                  {user.activeListingsCount}/{user.listingsCount} оголошень
                </p>
                <button
                  type="button"
                  onClick={() => router.push(`/admin/users/${user.id}`)}
                  className="mt-3 w-full rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
                >
                  Відкрити
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {total > limit ? (
        <div className="flex flex-col gap-3 rounded-lg border border-[#EAEAEA] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[#787774]">
            {(page - 1) * limit + 1}–{Math.min(page * limit, total)} з {total}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex-1 rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437] disabled:opacity-40 sm:flex-none"
            >
              Назад
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page * limit >= total}
              className="flex-1 rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437] disabled:opacity-40 sm:flex-none"
            >
              Вперед
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
