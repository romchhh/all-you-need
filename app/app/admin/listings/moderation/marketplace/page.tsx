'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AdminToast, type AdminToastState } from '@/components/admin/AdminToast';

interface Listing {
  id: number;
  title: string;
  description: string;
  price: string | number;
  currency: string | null;
  images: string;
  category: string;
  location: string | null;
  createdAt: string;
  createdVia?: string;
  user: {
    id: number;
    telegramId: string | null;
    username: string | null;
    firstName: string | null;
    lastName: string | null;
    email?: string | null;
  };
}

function MarketplaceModerationInner() {
  const searchParams = useSearchParams();
  const via = searchParams.get('via') || '';
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState<AdminToastState>(null);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
  }, []);

  const fetchListings = useCallback(async (nextOffset = 0, append = false) => {
    try {
      const qs = new URLSearchParams({
        status: 'pending',
        limit: '50',
        offset: String(nextOffset),
      });
      if (via === 'web' || via === 'mini_app') qs.set('via', via);
      const response = await fetch(`/api/admin/moderation/marketplace?${qs}`);
      if (!response.ok) {
        if (!append) setListings([]);
        setError('Не вдалося завантажити чергу модерації');
        return;
      }
      const data = await response.json();
      const next = data.listings || [];
      setListings((prev) => (append ? [...prev, ...next] : next));
      setTotal(Number(data.total || next.length));
      setHasMore(Boolean(data.hasMore));
      setOffset(nextOffset + next.length);
      setError('');
    } catch {
      if (!append) setListings([]);
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  }, [via]);

  useEffect(() => {
    setLoading(true);
    setOffset(0);
    void fetchListings(0, false);
  }, [fetchListings]);

  const handleApprove = async (listing: Listing) => {
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/moderation/marketplace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: listing.id, action: 'approve' }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setListings((prev) => prev.filter((l) => l.id !== listing.id));
        setTotal((prev) => Math.max(0, prev - 1));
        showToast('Оголошення схвалено', 'success');
      } else {
        showToast(
          [data.error, data.details].filter(Boolean).join(': ') || 'Не вдалося схвалити',
          'error',
        );
      }
    } catch {
      showToast('Помилка мережі при схваленні', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectConfirm = async () => {
    if (!selectedListing || !rejectionReason.trim()) return;
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/moderation/marketplace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: selectedListing.id,
          action: 'reject',
          reason: rejectionReason.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setListings((prev) => prev.filter((l) => l.id !== selectedListing.id));
        setTotal((prev) => Math.max(0, prev - 1));
        setShowRejectModal(false);
        setSelectedListing(null);
        setRejectionReason('');
        showToast('Оголошення відхилено', 'success');
      } else {
        showToast(
          [data.error, data.details].filter(Boolean).join(': ') || 'Не вдалося відхилити',
          'error',
        );
      }
    } catch {
      showToast('Помилка мережі при відхиленні', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const getImageUrl = (images: string) => {
    try {
      const parsed = typeof images === 'string' ? JSON.parse(images) : images;
      const image = Array.isArray(parsed) ? parsed[0] : parsed;
      if (!image) return '/images/mini-logo-placeholder.png';
      if (typeof image === 'string' && (image.startsWith('http') || image.startsWith('data:'))) {
        return image;
      }
      const cleanPath = String(image).split('?')[0] || '';
      const pathWithoutSlash = cleanPath.startsWith('/') ? cleanPath.slice(1) : cleanPath;
      return pathWithoutSlash ? `/api/images/${pathWithoutSlash}` : '/images/mini-logo-placeholder.png';
    } catch {
      return '/images/mini-logo-placeholder.png';
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  const viaLabel =
    via === 'web' ? 'Сайт' : via === 'mini_app' ? 'Mini App' : 'Усі джерела МП';

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">
            Модерація · Marketplace
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">{viaLabel}</h1>
          <p className="mt-1 text-sm text-[#787774]">
            У черзі: <span className="font-semibold tabular-nums text-[#1A1A1A]">{total}</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-1 rounded-lg border border-[#EAEAEA] bg-white p-1">
            {[
              { key: '', label: 'Усі' },
              { key: 'web', label: 'Сайт' },
              { key: 'mini_app', label: 'Mini App' },
            ].map((tab) => (
              <Link
                key={tab.key || 'all'}
                href={
                  tab.key
                    ? `/admin/listings/moderation/marketplace?via=${tab.key}`
                    : '/admin/listings/moderation/marketplace'
                }
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  via === tab.key
                    ? 'bg-[#1A1A1A] text-white'
                    : 'text-[#2F3437] hover:bg-[#F0EFEC]'
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/listings/moderation"
            className="rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#2F3437]"
          >
            Черга
          </Link>
          <Link
            href="/admin/listings/moderation/telegram"
            className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
          >
            Канал / бот
          </Link>
        </div>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}

      {listings.length === 0 && !error ? (
        <div className="rounded-lg border border-dashed border-[#EAEAEA] bg-white px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-[#1A1A1A]">Немає оголошень на модерації</h2>
          <p className="mt-1 text-sm text-[#787774]">
            Усі оголошення
            {via === 'web' ? ' з сайту' : via === 'mini_app' ? ' з Mini App' : ''} перевірено
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {listings.map((listing) => {
            const userLabel = [
              listing.user.firstName,
              listing.user.lastName,
              listing.user.username ? `@${listing.user.username}` : null,
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <article
                key={listing.id}
                className="rounded-lg border border-[#EAEAEA] bg-white p-4"
              >
                <div className="flex flex-col gap-4 sm:flex-row">
                  <img
                    src={getImageUrl(listing.images)}
                    alt=""
                    className="h-40 w-full shrink-0 rounded-md object-cover sm:h-28 sm:w-28"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/images/mini-logo-placeholder.png';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-[#1A1A1A]">{listing.title}</h3>
                      <span className="rounded px-2 py-0.5 text-[11px] font-medium bg-[#F0EFEC] text-[#787774]">
                        {listing.createdVia === 'web' ? 'Сайт' : 'Mini App'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium tabular-nums text-[#1A1A1A]">
                      {listing.price} {listing.currency || 'EUR'}
                    </p>
                    <p className="mt-2 line-clamp-2 text-sm text-[#787774]">{listing.description}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#787774]">
                      <span>{listing.category}</span>
                      <span>{listing.location || 'Без локації'}</span>
                      <span>{userLabel || listing.user.email || 'Користувач'}</span>
                      <span>
                        {new Date(listing.createdAt).toLocaleString('uk-UA', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleApprove(listing)}
                        disabled={actionLoading}
                        className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                      >
                        Схвалити
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedListing(listing);
                          setRejectionReason('');
                          setShowRejectModal(true);
                        }}
                        disabled={actionLoading}
                        className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437] disabled:opacity-50"
                      >
                        Відхилити
                      </button>
                      <Link
                        href={`/admin/listings/${listing.id}`}
                        className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437]"
                      >
                        Деталі
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
          {hasMore ? (
            <button
              type="button"
              onClick={() => void fetchListings(offset, true)}
              className="w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#1A1A1A]"
            >
              Показати ще
            </button>
          ) : null}
        </div>
      )}

      {showRejectModal && selectedListing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#EAEAEA] bg-white p-5">
            <h2 className="text-base font-semibold text-[#1A1A1A]">Відхилити оголошення</h2>
            <p className="mt-1 text-sm text-[#787774]">
              Вкажіть причину. За потреби кошти/пакет буде повернуто.
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Причина відхилення…"
              className="mt-4 h-28 w-full resize-none rounded-md border border-[#EAEAEA] bg-white p-3 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void handleRejectConfirm()}
                disabled={actionLoading || !rejectionReason.trim()}
                className="flex-1 rounded-md bg-[#9F2F2D] py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {actionLoading ? 'Обробка…' : 'Відхилити'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRejectModal(false);
                  setSelectedListing(null);
                }}
                disabled={actionLoading}
                className="flex-1 rounded-md border border-[#EAEAEA] py-2.5 text-sm font-medium text-[#2F3437]"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <AdminToast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function MarketplaceModerationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
          Завантаження…
        </div>
      }
    >
      <MarketplaceModerationInner />
    </Suspense>
  );
}
