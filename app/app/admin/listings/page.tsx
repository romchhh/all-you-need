'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { categories } from '@/constants/categories';

interface Listing {
  id: number;
  userId: number;
  title: string;
  description: string;
  price: string;
  currency: string | null;
  isFree: boolean;
  category: string;
  subcategory: string | null;
  condition: string | null;
  location: string;
  views: number;
  status: string;
  images: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  source?: 'marketplace' | 'telegram' | 'website' | 'mini_app' | 'parser';
  createdVia?: string;
  seller: {
    id: number;
    username: string | null;
    firstName: string | null;
    lastName: string | null;
    avatar: string | null;
    telegramId: string;
  };
  favoritesCount: number;
}

type ListingsTab = 'marketplace' | 'website' | 'mini_app' | 'telegram' | 'parser';

const LISTING_STATUSES = new Set([
  'all',
  'pending_moderation',
  'pending',
  'approved',
  'active',
  'sold',
  'deactivated',
  'expired',
  'rejected',
  'hidden',
]);

function normalizeListingsTab(raw: string | null): ListingsTab {
  if (raw === 'telegram') return 'telegram';
  if (raw === 'mini_app') return 'mini_app';
  if (raw === 'website' || raw === 'web') return 'website';
  if (raw === 'parser') return 'parser';
  return 'marketplace';
}

function normalizeStatus(raw: string | null): string {
  if (raw && LISTING_STATUSES.has(raw)) return raw;
  return 'all';
}

function sourceLabel(listing: Listing): string {
  if (listing.source === 'parser') return 'Парсер';
  if (listing.source === 'telegram' || listing.createdVia === 'telegram_bot') return 'Telegram бот';
  if (listing.source === 'website' || listing.createdVia === 'web') return 'Сайт';
  return 'Mini App';
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    pending_moderation: 'На модерації',
    pending: 'На модерації',
    approved: 'Схвалено',
    active: 'Активне',
    sold: 'Продано',
    deactivated: 'Знято',
    rejected: 'Відхилено',
    expired: 'Прострочено',
    hidden: 'Приховано',
  };
  return map[status] || status;
}

function statusTone(status: string): string {
  if (status === 'active' || status === 'approved') return 'bg-[#EDF3EC] text-[#346538]';
  if (status === 'pending' || status === 'pending_moderation') return 'bg-[#FBF3DB] text-[#956400]';
  if (status === 'sold') return 'bg-[#E1F3FE] text-[#1F6C9F]';
  return 'bg-[#F0EFEC] text-[#787774]';
}

const fieldClass =
  'w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]';

export default function AdminListingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 50;

  const [activeTab, setActiveTab] = useState<ListingsTab>(() =>
    normalizeListingsTab(searchParams?.get('source') || null),
  );

  const [statusFilter, setStatusFilter] = useState(() =>
    normalizeStatus(searchParams?.get('status') || null),
  );
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchFilter, setSearchFilter] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [userIdFilter, setUserIdFilter] = useState(() => searchParams?.get('userId') || '');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBulkActions, setShowBulkActions] = useState(false);

  const fetchListings = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('source', activeTab);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (dateFromFilter) params.set('dateFrom', dateFromFilter);
      if (dateToFilter) params.set('dateTo', dateToFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (searchFilter) params.set('search', searchFilter);
      if (userIdFilter) params.set('userId', userIdFilter);
      params.set('limit', limit.toString());
      params.set('offset', ((page - 1) * limit).toString());

      const response = await fetch(`/api/admin/listings?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setListings(data.listings);
        setTotal(data.total);
      } else {
        setError('Помилка завантаження оголошень');
      }
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchListings();
  }, [page, statusFilter, dateFromFilter, dateToFilter, categoryFilter, searchFilter, activeTab, userIdFilter]);

  const listingSourceParam = (listing: Listing) =>
    listing.source === 'telegram' || listing.createdVia === 'telegram_bot' || activeTab === 'telegram'
      ? 'telegram'
      : '';

  const handleDelete = async (listing: Listing) => {
    if (!confirm('Ви впевнені, що хочете видалити це оголошення?')) return;
    try {
      const source = listingSourceParam(listing);
      const response = await fetch(
        `/api/admin/listings?id=${listing.id}${source ? `&source=${source}` : ''}`,
        { method: 'DELETE' },
      );
      if (response.ok) void fetchListings();
      else alert('Помилка видалення оголошення');
    } catch {
      alert('Помилка підключення до сервера');
    }
  };

  const handleView = (listing: Listing) => {
    const source = listingSourceParam(listing);
    router.push(`/admin/listings/${listing.id}${source ? `?source=${source}` : ''}`);
  };

  const handleApplyFilters = () => {
    setSearchFilter(searchDraft);
    setPage(1);
  };

  const handleResetFilters = () => {
    setStatusFilter('all');
    setDateFromFilter('');
    setDateToFilter('');
    setCategoryFilter('all');
    setSearchFilter('');
    setSearchDraft('');
    setUserIdFilter('');
    setPage(1);
    router.replace(`/admin/listings?source=${activeTab}`);
    setSelectedIds(new Set());
    setShowBulkActions(false);
  };

  const handleTabChange = (tab: ListingsTab) => {
    setActiveTab(tab);
    setPage(1);
    setSelectedIds(new Set());
    setShowBulkActions(false);
    const qs = new URLSearchParams();
    qs.set('source', tab);
    if (statusFilter !== 'all') qs.set('status', statusFilter);
    if (userIdFilter) qs.set('userId', userIdFilter);
    router.push(`/admin/listings?${qs.toString()}`);
  };

  useEffect(() => {
    setActiveTab(normalizeListingsTab(searchParams?.get('source') || null));
    setStatusFilter(normalizeStatus(searchParams?.get('status') || null));
    setUserIdFilter(searchParams?.get('userId') || '');
    setPage(1);
  }, [searchParams]);

  const handleSelectAll = () => {
    if (selectedIds.size === listings.length) {
      setSelectedIds(new Set());
      setShowBulkActions(false);
    } else {
      setSelectedIds(new Set(listings.map((l) => l.id)));
      setShowBulkActions(true);
    }
  };

  const handleSelectListing = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
    setShowBulkActions(next.size > 0);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Ви впевнені, що хочете видалити ${selectedIds.size} оголошень?`)) return;
    try {
      await Promise.all(
        listings
          .filter((listing) => selectedIds.has(listing.id))
          .map(async (listing) => {
            const source = listingSourceParam(listing);
            const response = await fetch(
              `/api/admin/listings?id=${listing.id}${source ? `&source=${source}` : ''}`,
              { method: 'DELETE' },
            );
            if (!response.ok) throw new Error('delete failed');
          }),
      );
      setSelectedIds(new Set());
      setShowBulkActions(false);
      void fetchListings();
    } catch {
      alert('Помилка видалення оголошень');
    }
  };

  const handleBulkStatusChange = async (newStatus: string) => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Змінити статус ${selectedIds.size} оголошень на "${newStatus}"?`)) return;
    try {
      await Promise.all(
        listings
          .filter((listing) => selectedIds.has(listing.id))
          .map(async (listing) => {
            const response = await fetch(`/api/admin/listings/${listing.id}/update-status`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: newStatus,
                source: listingSourceParam(listing) || undefined,
              }),
            });
            if (!response.ok) throw new Error('status failed');
          }),
      );
      setSelectedIds(new Set());
      setShowBulkActions(false);
      void fetchListings();
    } catch {
      alert('Помилка зміни статусу оголошень');
    }
  };

  if (loading && listings.length === 0) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  const tabs: { id: ListingsTab; label: string }[] =
    activeTab === 'parser'
      ? [{ id: 'parser', label: 'Парсер' }]
      : [
          { id: 'marketplace', label: 'Усі МП' },
          { id: 'website', label: 'Сайт' },
          { id: 'mini_app', label: 'Mini App' },
          { id: 'telegram', label: 'Telegram бот' },
        ];

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">
          {activeTab === 'parser' ? 'Парсер' : 'Модерація оголошень'}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">
          {activeTab === 'parser' ? 'Оголошення парсера' : 'Оголошення'}
        </h1>
        <p className="mt-1 text-sm text-[#787774]">
          Усього: {total.toLocaleString()}
          {userIdFilter ? ` · користувач #${userIdFilter}` : ''}
        </p>
      </header>

      <div className="flex flex-wrap gap-1 rounded-lg border border-[#EAEAEA] bg-white p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleTabChange(tab.id)}
            className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Статус</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={fieldClass}
            >
              <option value="all">Всі</option>
              <option value="pending_moderation">На модерації</option>
              <option value="pending">На модерації (legacy)</option>
              <option value="approved">Схвалені</option>
              <option value="active">Активні</option>
              <option value="sold">Продані</option>
              <option value="deactivated">Зняті</option>
              <option value="hidden">Приховані</option>
              <option value="rejected">Відхилені</option>
              <option value="expired">Прострочені</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Дата від</span>
            <input
              type="date"
              value={dateFromFilter}
              onChange={(e) => setDateFromFilter(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Дата до</span>
            <input
              type="date"
              value={dateToFilter}
              onChange={(e) => setDateToFilter(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Категорія</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={fieldClass}
            >
              <option value="all">Всі</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2 lg:col-span-2">
            <span className="mb-1 block text-[11px] font-medium text-[#787774]">Пошук</span>
            <input
              type="text"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setSearchFilter(searchDraft);
                  setPage(1);
                }
              }}
              placeholder="Назва, опис, локація…"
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

      {showBulkActions && selectedIds.size > 0 ? (
        <div className="flex flex-col gap-3 rounded-lg border border-[#EAEAEA] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[#1A1A1A]">Вибрано: {selectedIds.size}</p>
          <div className="flex flex-wrap gap-2">
            <select
              onChange={(e) => void handleBulkStatusChange(e.target.value)}
              className={fieldClass + ' sm:w-auto'}
              defaultValue=""
            >
              <option value="" disabled>
                Змінити статус…
              </option>
              <option value="active">Схвалити й опублікувати</option>
              <option value="hidden">Приховати</option>
            </select>
            <button
              type="button"
              onClick={() => void handleBulkDelete()}
              className="rounded-md bg-[#9F2F2D] px-3 py-2 text-sm font-medium text-white"
            >
              Видалити
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedIds(new Set());
                setShowBulkActions(false);
              }}
              className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437]"
            >
              Скасувати
            </button>
          </div>
        </div>
      ) : null}

      <div className="admin-table-wrap hidden rounded-lg border border-[#EAEAEA] bg-white lg:block">
        <table>
          <thead>
            <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
              <th className="px-3 py-2.5 font-medium">
                <input
                  type="checkbox"
                  checked={selectedIds.size === listings.length && listings.length > 0}
                  onChange={handleSelectAll}
                />
              </th>
              <th className="px-3 py-2.5 font-medium">ID</th>
              <th className="px-3 py-2.5 font-medium">Назва</th>
              <th className="px-3 py-2.5 font-medium">Користувач</th>
              <th className="px-3 py-2.5 font-medium">Статус</th>
              <th className="px-3 py-2.5 font-medium">Джерело</th>
              <th className="px-3 py-2.5 font-medium">Перегляди</th>
              <th className="px-3 py-2.5 font-medium">Дата</th>
              <th className="px-3 py-2.5 font-medium" />
            </tr>
          </thead>
          <tbody>
            {listings.map((listing) => (
              <tr key={listing.id} className="border-b border-[#F0EFEC] last:border-0">
                <td className="px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(listing.id)}
                    onChange={() => handleSelectListing(listing.id)}
                  />
                </td>
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#787774]">{listing.id}</td>
                <td className="max-w-[200px] truncate px-3 py-2.5 text-sm text-[#1A1A1A]" title={listing.title}>
                  {listing.title}
                </td>
                <td className="max-w-[140px] truncate px-3 py-2.5 text-sm text-[#787774]">
                  {listing.seller.firstName || listing.seller.username || 'Користувач'}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(listing.status)}`}
                  >
                    {statusLabel(listing.status)}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-sm text-[#787774]">{sourceLabel(listing)}</td>
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#1A1A1A]">{listing.views}</td>
                <td className="px-3 py-2.5 text-sm tabular-nums text-[#787774]">
                  {new Date(listing.createdAt).toLocaleDateString('uk-UA')}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleView(listing)}
                      className="text-xs font-medium text-[#1A1A1A] underline-offset-2 hover:underline"
                    >
                      Відкрити
                    </button>
                    <button
                      type="button"
                      onClick={() => router.push(`/admin/users/${listing.userId}`)}
                      className="text-xs font-medium text-[#787774] underline-offset-2 hover:underline"
                    >
                      Юзер
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(listing)}
                      className="text-xs font-medium text-[#9F2F2D] underline-offset-2 hover:underline"
                    >
                      Видалити
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {listings.length === 0 && !loading ? (
        <div className="rounded-lg border border-[#EAEAEA] bg-white px-4 py-8 text-center text-sm text-[#787774]">
          Оголошень за цими фільтрами немає
        </div>
      ) : null}

      <div className="space-y-2 lg:hidden">
        {listings.map((listing) => (
          <div key={listing.id} className="rounded-lg border border-[#EAEAEA] bg-white p-3">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={selectedIds.has(listing.id)}
                onChange={() => handleSelectListing(listing.id)}
                className="mt-1"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs tabular-nums text-[#787774]">#{listing.id}</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(listing.status)}`}
                  >
                    {statusLabel(listing.status)}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-[#1A1A1A]">{listing.title}</p>
                <p className="mt-1 text-xs text-[#787774]">
                  {listing.seller.firstName || listing.seller.username || 'Користувач'} ·{' '}
                  {sourceLabel(listing)} · {listing.views} перегл.
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleView(listing)}
                    className="rounded-md bg-[#1A1A1A] px-2 py-2 text-xs font-medium text-white"
                  >
                    Відкрити
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push(`/admin/users/${listing.userId}`)}
                    className="rounded-md border border-[#EAEAEA] px-2 py-2 text-xs font-medium text-[#2F3437]"
                  >
                    Юзер
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(listing)}
                    className="rounded-md border border-[#FDEBEC] bg-[#FDEBEC] px-2 py-2 text-xs font-medium text-[#9F2F2D]"
                  >
                    Видалити
                  </button>
                </div>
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
