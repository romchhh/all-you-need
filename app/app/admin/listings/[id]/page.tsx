'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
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
  promotionType: string | null;
  promotionEnds: string | null;
  source?: 'marketplace' | 'telegram';
  seller: {
    id: number;
    username: string | null;
    firstName: string | null;
    lastName: string | null;
    avatar: string | null;
    phone: string | null;
    telegramId: string;
  };
  favoritesCount: number;
}

const fieldClass =
  'w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]';

function statusLabel(status: string) {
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

function promotionLabel(type: string) {
  const first = type.split(',')[0]?.trim();
  if (first === 'vip') return 'VIP';
  if (first === 'top_category') return 'ТОП категорії';
  if (first === 'highlighted') return 'Виділення';
  return type;
}

export default function AdminListingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params?.id as string;
  const sourceParam = searchParams?.get('source') === 'telegram' ? 'telegram' : '';
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editSubcategory, setEditSubcategory] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);

  const listingQuery = sourceParam ? `?source=${sourceParam}` : '';

  const fetchListing = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const response = await fetch(`/api/admin/listings/${id}${listingQuery}`);
      if (response.ok) {
        const data = await response.json();
        setListing(data);
        setEditCategory(data.category || '');
        setEditSubcategory(data.subcategory ?? null);
        setError('');
      } else {
        setError('Помилка завантаження оголошення');
      }
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (id) void fetchListing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, sourceParam]);

  const isTelegram = listing?.source === 'telegram' || sourceParam === 'telegram';

  const handleDelete = async () => {
    if (!confirm('Ви впевнені, що хочете видалити це оголошення?')) return;
    try {
      const response = await fetch(
        `/api/admin/listings?id=${id}${isTelegram ? '&source=telegram' : ''}`,
        { method: 'DELETE' },
      );
      if (response.ok) {
        router.push(isTelegram ? '/admin/listings?source=telegram' : '/admin/listings?source=marketplace');
      } else {
        alert('Помилка видалення оголошення');
      }
    } catch {
      alert('Помилка підключення до сервера');
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    try {
      const response = await fetch(`/api/admin/listings/${id}/update-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          source: isTelegram ? 'telegram' : undefined,
        }),
      });
      if (response.ok) {
        if (listing) setListing({ ...listing, status: newStatus });
        await fetchListing(true);
      } else {
        const payload = await response.json().catch(() => ({}));
        alert(`Помилка зміни статусу: ${payload.error || 'Невідома помилка'}`);
      }
    } catch {
      alert('Помилка підключення до сервера');
    }
  };

  const subcategoriesForCategory = useMemo(() => {
    const cat = categories.find((c) => c.id === editCategory);
    return cat && 'subcategories' in cat && cat.subcategories ? cat.subcategories : [];
  }, [editCategory]);

  const handleCategoryChange = async () => {
    if (!id) return;
    setSavingCategory(true);
    try {
      const response = await fetch(`/api/admin/listings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: editCategory,
          subcategory: editSubcategory || null,
          source: isTelegram ? 'telegram' : undefined,
        }),
      });
      if (response.ok) {
        if (listing) {
          setListing({ ...listing, category: editCategory, subcategory: editSubcategory });
        }
        await fetchListing(true);
      } else {
        const data = await response.json();
        alert(data.error || 'Помилка зміни категорії');
      }
    } catch {
      alert('Помилка підключення до сервера');
    } finally {
      setSavingCategory(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
        {error || 'Оголошення не знайдено'}
      </div>
    );
  }

  const sellerName =
    listing.seller.firstName && listing.seller.lastName
      ? `${listing.seller.firstName} ${listing.seller.lastName}`
      : listing.seller.firstName || listing.seller.username || 'Користувач';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-3 text-sm font-medium text-[#1A1A1A] underline-offset-2 hover:underline"
          >
            ← Назад
          </button>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">
            {isTelegram ? 'Telegram бот' : 'Маркетплейс'}
          </p>
          <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight text-[#1A1A1A]">
            {listing.title}
          </h1>
          <p className="mt-1 text-sm text-[#787774]">
            #{listing.id} · {statusLabel(listing.status)}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <select
            value={listing.status}
            onChange={(e) => void handleStatusChange(e.target.value)}
            className={fieldClass + ' sm:w-auto'}
          >
            <option value="pending_moderation">На модерації</option>
            <option value="pending">На модерації (legacy)</option>
            <option value="approved">Схвалено</option>
            <option value="active">Активне</option>
            <option value="sold">Продано</option>
            <option value="deactivated">Знято</option>
            <option value="rejected">Відхилено</option>
            <option value="expired">Прострочено</option>
            <option value="hidden">Приховано</option>
          </select>
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="rounded-md bg-[#9F2F2D] px-3 py-2 text-sm font-medium text-white"
          >
            Видалити
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {listing.images && listing.images.length > 0 ? (
            <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Зображення</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {listing.images.map((image, index) => {
                  let imageUrl = '';
                  if (image?.startsWith('http')) {
                    imageUrl = image;
                  } else {
                    const cleanPath = image?.split('?')[0] || image;
                    const pathWithoutSlash = cleanPath?.startsWith('/') ? cleanPath.slice(1) : cleanPath;
                    imageUrl = pathWithoutSlash ? `/api/images/${pathWithoutSlash}` : '';
                  }
                  return (
                    <img
                      key={index}
                      src={imageUrl || '/images/mini-logo-placeholder.png'}
                      alt={`${listing.title} ${index + 1}`}
                      className="h-32 w-full rounded-md object-cover sm:h-40"
                      onError={(e) => {
                        e.currentTarget.src = '/images/mini-logo-placeholder.png';
                        e.currentTarget.alt = 'Зображення недоступне';
                      }}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          {isTelegram && (!listing.images || listing.images.length === 0) ? (
            <section className="rounded-lg border border-dashed border-[#EAEAEA] bg-white p-6 text-center text-sm text-[#787774]">
              Telegram-фото зберігається як file_id і тут не показується
            </section>
          ) : null}

          <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Опис</h2>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#1A1A1A]">
              {listing.description}
            </p>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Деталі</h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-[11px] font-medium text-[#787774]">Ціна</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums text-[#1A1A1A]">
                  {listing.isFree ? 'Безкоштовно' : `${listing.price} ${listing.currency || ''}`}
                </dd>
              </div>
              <div>
                <dt className="mb-1 text-[11px] font-medium text-[#787774]">Категорія</dt>
                <dd className="space-y-2">
                  <select
                    value={editCategory}
                    onChange={(e) => {
                      setEditCategory(e.target.value);
                      setEditSubcategory(null);
                    }}
                    className={fieldClass}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {subcategoriesForCategory.length > 0 ? (
                    <select
                      value={editSubcategory ?? ''}
                      onChange={(e) => setEditSubcategory(e.target.value || null)}
                      className={fieldClass}
                    >
                      <option value="">— Підкатегорія —</option>
                      {subcategoriesForCategory.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleCategoryChange()}
                    disabled={
                      savingCategory ||
                      (editCategory === listing.category &&
                        editSubcategory === (listing.subcategory ?? null))
                    }
                    className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
                  >
                    {savingCategory ? 'Збереження…' : 'Зберегти категорію'}
                  </button>
                </dd>
              </div>
              {listing.condition ? (
                <div>
                  <dt className="text-[11px] font-medium text-[#787774]">Стан</dt>
                  <dd className="mt-1 text-[#1A1A1A]">{listing.condition}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-[11px] font-medium text-[#787774]">Локація</dt>
                <dd className="mt-1 break-words text-[#1A1A1A]">{listing.location || '—'}</dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-[11px] font-medium text-[#787774]">Перегляди</dt>
                  <dd className="mt-1 tabular-nums text-[#1A1A1A]">{listing.views}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-[#787774]">В обраному</dt>
                  <dd className="mt-1 tabular-nums text-[#1A1A1A]">{listing.favoritesCount}</dd>
                </div>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-[#787774]">Створено</dt>
                <dd className="mt-1 text-[#1A1A1A]">
                  {new Date(listing.createdAt).toLocaleString('uk-UA')}
                </dd>
              </div>
              {listing.publishedAt ? (
                <div>
                  <dt className="text-[11px] font-medium text-[#787774]">Опубліковано</dt>
                  <dd className="mt-1 text-[#1A1A1A]">
                    {new Date(listing.publishedAt).toLocaleString('uk-UA')}
                  </dd>
                </div>
              ) : null}

              <div className="border-t border-[#F0EFEC] pt-3">
                <dt className="text-[11px] font-medium text-[#787774]">Реклама</dt>
                {listing.promotionType && listing.promotionEnds ? (
                  <dd className="mt-2 space-y-1">
                    <span className="inline-flex rounded bg-[#FBF3DB] px-2 py-0.5 text-[11px] font-medium text-[#956400]">
                      {promotionLabel(listing.promotionType)}
                    </span>
                    <p className="text-[#1A1A1A]">
                      До {new Date(listing.promotionEnds).toLocaleString('uk-UA')}
                    </p>
                    <p className="text-xs text-[#787774]">
                      {(() => {
                        const daysLeft = Math.ceil(
                          (new Date(listing.promotionEnds).getTime() - Date.now()) /
                            (1000 * 60 * 60 * 24),
                        );
                        if (daysLeft > 0) {
                          return `Залишилось: ${daysLeft} ${daysLeft === 1 ? 'день' : daysLeft <= 4 ? 'дні' : 'днів'}`;
                        }
                        return 'Реклама закінчилась';
                      })()}
                    </p>
                  </dd>
                ) : (
                  <dd className="mt-1 text-[#787774]">Реклама не куплена</dd>
                )}
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Продавець</h2>
            <div className="space-y-1 text-sm">
              <p className="font-medium break-words text-[#1A1A1A]">{sellerName}</p>
              {listing.seller.username ? (
                <p className="break-words text-[#787774]">@{listing.seller.username}</p>
              ) : null}
              {listing.seller.phone ? (
                <p className="break-words text-[#1A1A1A]">{listing.seller.phone}</p>
              ) : null}
              {listing.seller.telegramId ? (
                <p className="break-words text-[#787774]">Telegram ID: {listing.seller.telegramId}</p>
              ) : null}
              <button
                type="button"
                onClick={() => router.push(`/admin/users/${listing.userId}`)}
                className="mt-3 rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
              >
                Переглянути профіль
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
