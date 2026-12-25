'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

interface User {
  id: number;
  telegramId: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  phone: string | null;
  avatar: string | null;
  balance: number;
  rating: number;
  reviewsCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastActiveAt: string | null;
  stats: {
    listingsCount: number;
    activeListingsCount: number;
    pendingListingsCount: number;
    soldListingsCount: number;
    totalViews: number;
    favoritesCount: number;
  };
  recentListings: Array<{
    id: number;
    title: string;
    status: string;
    views: number;
    createdAt: string;
    promotionType: string | null;
    promotionEnds: string | null;
  }>;
}

const PROMO_OPTIONS: { value: string; label: string }[] = [
  { value: 'highlighted', label: 'Виділення' },
  { value: 'top_category', label: 'ТОП категорії' },
  { value: 'vip', label: 'VIP' },
];

export default function AdminUserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [creditAmount, setCreditAmount] = useState('');
  const [crediting, setCrediting] = useState(false);
  const [creditMessage, setCreditMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [grantForm, setGrantForm] = useState<Record<number, { type: string; days: number }>>({});
  const [grantingId, setGrantingId] = useState<number | null>(null);
  const [grantFlash, setGrantFlash] = useState<{
    listingId: number;
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const grantDraft = (listingId: number) =>
    grantForm[listingId] ?? { type: 'highlighted', days: 7 };

  const formatAdminDateTime = (value: string | null | undefined) => {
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
  };

  const formatListingPromo = (listing: User['recentListings'][number]) => {
    if (!listing.promotionType) return '—';
    const ends = listing.promotionEnds ? new Date(listing.promotionEnds) : null;
    const active = ends ? ends.getTime() > Date.now() : false;
    const typeLabel = listing.promotionType.split(',').map((t) => t.trim()).join(', ');
    if (!ends) return typeLabel;
    return `${typeLabel} · ${active ? `до ${ends.toLocaleString('uk-UA')}` : 'закінчилась'}`;
  };

  useEffect(() => {
    if (id) {
      fetchUser();
    }
  }, [id]);

  const fetchUser = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await fetch(`/api/admin/users/${id}`);
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setUser({
          ...data,
          balance: Number(data.balance) || 0,
          rating: Number(data.rating) || 0,
          reviewsCount: Number(data.reviewsCount) || 0,
          stats: {
            listingsCount: Number(data.stats?.listingsCount) || 0,
            activeListingsCount: Number(data.stats?.activeListingsCount) || 0,
            pendingListingsCount: Number(data.stats?.pendingListingsCount) || 0,
            soldListingsCount: Number(data.stats?.soldListingsCount) || 0,
            totalViews: Number(data.stats?.totalViews) || 0,
            favoritesCount: Number(data.stats?.favoritesCount) || 0,
          },
          recentListings: Array.isArray(data.recentListings) ? data.recentListings : [],
          fullName: data.fullName || data.firstName || data.username || 'Користувач',
        });
      } else {
        setError(
          [data.error, data.details].filter(Boolean).join(': ') ||
            'Помилка завантаження користувача',
        );
      }
    } catch (err) {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!user) return;

    if (!confirm(`Ви впевнені, що хочете ${user.isActive ? 'заблокувати' : 'розблокувати'} цього користувача?`)) {
      return;
    }

    try {
      setUpdating(true);
      const response = await fetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isActive: !user.isActive }),
      });

      if (response.ok) {
        fetchUser();
      } else {
        alert('Помилка зміни статусу користувача');
      }
    } catch (err) {
      alert('Помилка підключення до сервера');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!user) return;
    if (!confirm('Видалити користувача з бази? Він зможе пройти реєстрацію заново. Всі оголошення та дані будуть видалені.')) {
      return;
    }

    try {
      setDeleting(true);
      const response = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });

      if (response.ok) {
        router.push('/admin/users');
      } else {
        const data = await response.json().catch(() => ({}));
        alert(
          [data.error, data.details].filter(Boolean).join('\n') ||
            'Помилка видалення користувача',
        );
      }
    } catch (err) {
      alert('Помилка підключення до сервера');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreditBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const amount = parseFloat(creditAmount.replace(',', '.'));
    if (isNaN(amount) || amount <= 0) {
      setCreditMessage({ type: 'error', text: 'Введіть коректну суму (додатнє число)' });
      return;
    }

    setCreditMessage(null);
    try {
      setCrediting(true);
      const response = await fetch(`/api/admin/users/${id}/credit-balance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        setCreditMessage({
          type: 'success',
          text: `Нараховано ${data.creditedAmount.toFixed(2)} EUR. Новий баланс: ${data.newBalance.toFixed(2)} EUR.`,
        });
        setCreditAmount('');
        fetchUser();
      } else {
        setCreditMessage({
          type: 'error',
          text: data.error || 'Помилка нарахування балансу',
        });
      }
    } catch (err) {
      setCreditMessage({ type: 'error', text: 'Помилка підключення до сервера' });
    } finally {
      setCrediting(false);
    }
  };

  const handleGrantPromotion = async (listingId: number) => {
    const d = grantDraft(listingId);
    setGrantingId(listingId);
    setGrantFlash(null);
    try {
      const response = await fetch(`/api/admin/listings/${listingId}/grant-promotion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promotionType: d.type,
          durationDays: d.days,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setGrantFlash({
          listingId,
          kind: 'err',
          text: typeof data.error === 'string' ? data.error : 'Помилка нарахування',
        });
        return;
      }
      setGrantFlash({
        listingId,
        kind: 'ok',
        text: `Нараховано до ${new Date(data.promotionEnds).toLocaleString('uk-UA')}`,
      });
      fetchUser();
    } catch {
      setGrantFlash({ listingId, kind: 'err', text: 'Помилка підключення' });
    } finally {
      setGrantingId(null);
    }
  };

  const avatarSrc = user?.avatar
    ? user.avatar.startsWith('http')
      ? user.avatar
      : `/api/images/${user.avatar.replace(/^\//, '')}`
    : '';

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
        {error || 'Користувач не знайдено'}
      </div>
    );
  }

  const StatCard = ({
    title,
    value,
    subtitle,
  }: {
    title: string;
    value: number | string;
    subtitle?: string;
  }) => (
    <div className="rounded-lg border border-[#EAEAEA] bg-white p-4">
      <p className="truncate text-[11px] font-medium uppercase tracking-[0.06em] text-[#787774]">{title}</p>
      <p className="mt-2 truncate text-2xl font-semibold tracking-tight tabular-nums text-[#1A1A1A]">{value}</p>
      {subtitle ? <p className="mt-1 truncate text-xs text-[#787774]">{subtitle}</p> : null}
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex-1 min-w-0">
          <button
            onClick={() => router.back()}
            className="mb-3 text-sm font-medium text-[#1A1A1A] underline-offset-2 hover:underline sm:mb-4"
          >
            ← Назад
          </button>
          <div className="flex items-center gap-3 sm:gap-4">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={user.fullName}
                className="h-12 w-12 shrink-0 rounded-full object-cover sm:h-16 sm:w-16"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  if (e.currentTarget.nextElementSibling) {
                    (e.currentTarget.nextElementSibling as HTMLElement).style.display = 'flex';
                  }
                }}
              />
            ) : null}
            <div
              className={`h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F0EFEC] sm:h-16 sm:w-16 ${
                avatarSrc ? 'hidden' : 'flex'
              }`}
            >
              <span className="text-xl text-[#1A1A1A] sm:text-2xl">
                {user.fullName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="break-words text-2xl font-semibold tracking-tight text-[#1A1A1A]">
                {user.fullName}
              </h1>
              {user.username ? (
                <p className="mt-1 break-words text-sm text-[#787774]">@{user.username}</p>
              ) : null}
              <p className="mt-1 break-words text-sm text-[#787774]">
                ID: {user.id} · Telegram ID: {user.telegramId}
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={handleToggleStatus}
            disabled={updating || deleting}
            className={`w-full rounded-md px-3 py-2 text-sm font-medium text-white sm:w-auto disabled:cursor-not-allowed disabled:opacity-50 ${
              user.isActive ? 'bg-[#9F2F2D]' : 'bg-[#1A1A1A]'
            }`}
          >
            {updating ? 'Обробка...' : user.isActive ? 'Заблокувати' : 'Розблокувати'}
          </button>
          <button
            onClick={handleDeleteUser}
            disabled={updating || deleting}
            className="w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#9F2F2D] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {deleting ? 'Видалення...' : 'Видалити користувача'}
          </button>
        </div>
      </div>

      {/* Основна інформація */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Рейтинг"
          value={Number(user.rating || 0).toFixed(1)}
          subtitle={`${Number(user.reviewsCount || 0)} відгуків`}
        />
        <StatCard
          title="Баланс"
          value={`${Number(user.balance || 0).toFixed(2)} EUR`}
        />
        <StatCard
          title="Статус"
          value={user.isActive ? 'Активний' : 'Заблокований'}
        />
        <StatCard
          title="Останній захід"
          value={formatAdminDateTime(user.lastActiveAt)}
        />
      </div>

      {/* Нарахування на баланс */}
      <div className="rounded-lg border border-[#EAEAEA] bg-white p-4 sm:p-6">
        <h2 className="mb-2 text-sm font-semibold text-[#1A1A1A]">Нарахувати на баланс</h2>
        <p className="mb-3 text-sm text-[#787774]">
          Додайте кошти на баланс користувача. Сума вказується в EUR.
        </p>
        <form onSubmit={handleCreditBalance} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full sm:w-40">
            <label htmlFor="credit-amount" className="mb-1 block text-[11px] font-medium text-[#787774]">
              Сума (EUR)
            </label>
            <input
              id="credit-amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={creditAmount}
              onChange={(e) => setCreditAmount(e.target.value)}
              className="w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
              disabled={crediting}
            />
          </div>
          <button
            type="submit"
            disabled={crediting || !creditAmount.trim()}
            className="rounded-md bg-[#1A1A1A] px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {crediting ? 'Нарахування…' : 'Нарахувати'}
          </button>
        </form>
        {creditMessage ? (
          <div
            className={`mt-3 rounded-md px-3 py-2 text-sm ${
              creditMessage.type === 'success'
                ? 'border border-[#EDF3EC] bg-[#EDF3EC] text-[#346538]'
                : 'border border-[#FDEBEC] bg-[#FDEBEC] text-[#9F2F2D]'
            }`}
          >
            {creditMessage.text}
          </div>
        ) : null}
      </div>

      {/* Контактна інформація */}
      <div className="rounded-lg border border-[#EAEAEA] bg-white p-4 sm:p-6">
        <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Контактна інформація</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-medium text-[#787774]">Ім'я</dt>
            <dd className="mt-1 break-words text-sm text-[#1A1A1A]">{user.firstName || 'Не вказано'}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[#787774]">Прізвище</dt>
            <dd className="mt-1 break-words text-sm text-[#1A1A1A]">{user.lastName || 'Не вказано'}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[#787774]">Телефон</dt>
            <dd className="mt-1 break-words text-sm text-[#1A1A1A]">{user.phone || 'Не вказано'}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[#787774]">Дата реєстрації</dt>
            <dd className="mt-1 text-sm text-[#1A1A1A]">{new Date(user.createdAt).toLocaleString('uk-UA')}</dd>
          </div>
        </dl>
      </div>

      {/* Статистика оголошень */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Статистика оголошень</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          <StatCard
            title="Всього оголошень"
            value={user.stats.listingsCount}
          />
          <StatCard
            title="Активних"
            value={user.stats.activeListingsCount}
          />
          <StatCard
            title="На модерації"
            value={user.stats.pendingListingsCount}
          />
          <StatCard
            title="Проданих"
            value={user.stats.soldListingsCount}
          />
          <StatCard
            title="Переглядів"
            value={user.stats.totalViews.toLocaleString()}
          />
          <StatCard
            title="В обраному"
            value={user.stats.favoritesCount}
          />
        </div>
      </div>

      {/* Оголошення користувача та нарахування реклами */}
      <div>
        <h2 className="mb-2 text-sm font-semibold text-[#1A1A1A]">Оголошення користувача</h2>
        <p className="mb-3 text-sm text-[#787774]">
          До 100 оголошень. Рекламу можна нарахувати без списання з балансу.
        </p>
        {!user.recentListings?.length ? (
          <div className="rounded-lg border border-[#EAEAEA] bg-white p-6 text-sm text-[#787774]">
            Немає оголошень
          </div>
        ) : (
          <>
          <div className="hidden overflow-hidden rounded-lg border border-[#EAEAEA] bg-white lg:block">
            <div className="admin-table-wrap">
              <table>
                <thead>
                  <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
                    <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                      Назва
                    </th>
                    <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                      Статус
                    </th>
                    <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                      Реклама зараз
                    </th>
                    <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                      Нарахувати
                    </th>
                    <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                      Перегляди
                    </th>
                    <th className="px-3 py-2.5 font-medium whitespace-nowrap">
                      Дії
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {user.recentListings.map((listing) => {
                    const d = grantDraft(listing.id);
                    return (
                      <tr key={listing.id} className="border-b border-[#F0EFEC] last:border-0">
                        <td className="px-3 py-2.5 text-sm text-[#1A1A1A]">
                          <div className="max-w-[200px] truncate" title={listing.title}>
                            {listing.title}
                          </div>
                          <div className="mt-0.5 text-xs text-[#787774]">#{listing.id}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                              listing.status === 'active'
                                ? 'bg-[#EDF3EC] text-[#346538]'
                                : listing.status === 'pending' || listing.status === 'pending_moderation'
                                  ? 'bg-[#FBF3DB] text-[#956400]'
                                  : 'bg-[#F0EFEC] text-[#787774]'
                            }`}
                          >
                            {listing.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-[#2F3437] max-w-[280px]">
                          {formatListingPromo(listing)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={d.type}
                              onChange={(e) =>
                                setGrantForm((prev) => ({
                                  ...prev,
                                  [listing.id]: { ...d, type: e.target.value },
                                }))
                              }
                              className="max-w-[140px] rounded border border-[#EAEAEA] bg-white px-2 py-1.5 text-xs text-[#1A1A1A]"
                              disabled={grantingId === listing.id}
                            >
                              {PROMO_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              max={90}
                              value={d.days}
                              onChange={(e) =>
                                setGrantForm((prev) => ({
                                  ...prev,
                                  [listing.id]: {
                                    ...d,
                                    days: Math.min(90, Math.max(1, parseInt(e.target.value, 10) || 7)),
                                  },
                                }))
                              }
                              className="w-14 rounded border border-[#EAEAEA] px-2 py-1.5 text-xs text-[#1A1A1A]"
                              disabled={grantingId === listing.id}
                              title="Днів"
                            />
                            <span className="text-xs text-[#787774]">дн.</span>
                            <button
                              type="button"
                              onClick={() => handleGrantPromotion(listing.id)}
                              disabled={grantingId === listing.id}
                              className="rounded bg-[#1A1A1A] px-2 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                            >
                              {grantingId === listing.id ? '…' : 'OK'}
                            </button>
                          </div>
                          {grantFlash?.listingId === listing.id && (
                            <p
                              className={`mt-1 text-xs ${
                                grantFlash.kind === 'ok' ? 'text-[#346538]' : 'text-[#9F2F2D]'
                              }`}
                            >
                              {grantFlash.text}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-sm tabular-nums text-[#1A1A1A] whitespace-nowrap">
                          {listing.views}
                        </td>
                        <td className="px-3 py-2.5 text-sm">
                          <button
                            type="button"
                            onClick={() => router.push(`/admin/listings/${listing.id}`)}
                            className="text-xs font-medium text-[#1A1A1A] underline-offset-2 hover:underline whitespace-nowrap"
                          >
                            Відкрити
                          </button>
                          <div className="mt-1 text-[10px] text-[#787774]">
                            {new Date(listing.createdAt).toLocaleDateString('uk-UA')}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="space-y-2 lg:hidden">
            {user.recentListings.map((listing) => {
              const d = grantDraft(listing.id);
              return (
                <div key={listing.id} className="rounded-lg border border-[#EAEAEA] bg-white p-3">
                  <p className="text-sm font-medium text-[#1A1A1A]">{listing.title}</p>
                  <p className="mt-1 text-xs text-[#787774]">
                    #{listing.id} · {listing.status} · {listing.views} перегл.
                  </p>
                  <p className="mt-1 text-xs text-[#2F3437]">{formatListingPromo(listing)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      value={d.type}
                      onChange={(e) =>
                        setGrantForm((prev) => ({
                          ...prev,
                          [listing.id]: { ...d, type: e.target.value },
                        }))
                      }
                      className="min-w-0 flex-1 rounded-md border border-[#EAEAEA] bg-white px-2 py-2 text-xs text-[#1A1A1A]"
                      disabled={grantingId === listing.id}
                    >
                      {PROMO_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={d.days}
                      onChange={(e) =>
                        setGrantForm((prev) => ({
                          ...prev,
                          [listing.id]: {
                            ...d,
                            days: Math.min(90, Math.max(1, parseInt(e.target.value, 10) || 7)),
                          },
                        }))
                      }
                      className="w-16 rounded-md border border-[#EAEAEA] px-2 py-2 text-xs text-[#1A1A1A]"
                      disabled={grantingId === listing.id}
                    />
                    <button
                      type="button"
                      onClick={() => void handleGrantPromotion(listing.id)}
                      disabled={grantingId === listing.id}
                      className="rounded-md bg-[#1A1A1A] px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                    >
                      {grantingId === listing.id ? '…' : 'Нарахувати'}
                    </button>
                  </div>
                  {grantFlash?.listingId === listing.id ? (
                    <p
                      className={`mt-2 text-xs ${
                        grantFlash.kind === 'ok' ? 'text-[#346538]' : 'text-[#9F2F2D]'
                      }`}
                    >
                      {grantFlash.text}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => router.push(`/admin/listings/${listing.id}`)}
                    className="mt-3 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-xs font-medium text-[#1A1A1A]"
                  >
                    Відкрити оголошення
                  </button>
                </div>
              );
            })}
          </div>
          </>
        )}
      </div>

      {/* Перегляд всіх оголошень користувача */}
      <div>
        <button
          onClick={() => router.push(`/admin/listings?source=marketplace&userId=${user.id}`)}
          className="w-full rounded-md bg-[#1A1A1A] px-4 py-2 text-sm font-medium text-white sm:w-auto"
        >
          Переглянути всі оголошення користувача
        </button>
      </div>
    </div>
  );
}
