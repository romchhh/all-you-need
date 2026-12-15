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

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
  }, []);

  const fetchListings = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ status: 'pending' });
      if (via === 'web' || via === 'mini_app') qs.set('via', via);
      const response = await fetch(`/api/admin/moderation/marketplace?${qs}`);
      if (!response.ok) {
        setListings([]);
        return;
      }
      const data = await response.json();
      setListings(data.listings || []);
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, [via]);

  useEffect(() => {
    setLoading(true);
    void fetchListings();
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
      if (!image) return '/placeholder.png';
      if (typeof image === 'string' && (image.startsWith('http') || image.startsWith('data:'))) {
        return image;
      }
      const cleanPath = String(image).split('?')[0] || '';
      const pathWithoutSlash = cleanPath.startsWith('/') ? cleanPath.slice(1) : cleanPath;
      return pathWithoutSlash ? `/api/images/${pathWithoutSlash}` : '/placeholder.png';
    } catch {
      return '/placeholder.png';
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-[#313B2A]">
        Завантаження…
      </div>
    );
  }

  const viaLabel =
    via === 'web' ? 'Сайт (web)' : via === 'mini_app' ? 'Mini App' : 'Усі джерела МП';

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#313B2A]/55">
            Модерація · Marketplace
          </p>
          <h1 className="mt-1 text-[26px] font-bold tracking-tight text-[#1E201D]">{viaLabel}</h1>
          <p className="mt-1 text-[13px] text-[#313B2A]/70">
            У черзі: <span className="font-semibold text-[#1E201D]">{listings.length}</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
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
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  via === tab.key
                    ? 'bg-[#1E201D] text-[#EFF4E7]'
                    : 'bg-white text-[#313B2A] ring-1 ring-[#1E201D]/10 hover:bg-[#E8F0D4]/50'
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
            className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#313B2A] ring-1 ring-[#1E201D]/10"
          >
            ← Черга
          </Link>
          <Link
            href="/admin/listings/moderation/telegram"
            className="rounded-full bg-[#1E201D] px-4 py-2 text-[13px] font-semibold text-[#EFF4E7]"
          >
            Канал / бот
          </Link>
        </div>
      </div>

      {listings.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-[#1E201D]/15 bg-white px-6 py-14 text-center">
          <h2 className="text-xl font-semibold text-[#1E201D]">Немає оголошень на модерації</h2>
          <p className="mt-2 text-[13px] text-[#313B2A]/70">
            Усі оголошення
            {via === 'web' ? ' з сайту' : via === 'mini_app' ? ' з Mini App' : ''} перевірено
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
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
                className="overflow-hidden rounded-[22px] border border-[#1E201D]/10 bg-white shadow-[0_8px_24px_rgba(30,32,29,0.04)]"
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:gap-5 sm:p-5">
                  <img
                    src={getImageUrl(listing.images)}
                    alt=""
                    className="h-40 w-full shrink-0 rounded-2xl object-cover sm:h-36 sm:w-36"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/placeholder.png';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[17px] font-bold text-[#1E201D]">{listing.title}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          listing.createdVia === 'web'
                            ? 'bg-[#E8F0D4] text-[#313B2A]'
                            : 'bg-[#EFF4E7] text-[#313B2A]'
                        }`}
                      >
                        {listing.createdVia === 'web' ? 'Сайт' : 'Mini App'}
                      </span>
                    </div>
                    <p className="mt-1 text-[18px] font-bold text-[#313B2A]">
                      {listing.price} {listing.currency || 'EUR'}
                    </p>
                    <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[#313B2A]/75">
                      {listing.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#313B2A]/70">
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
                        className="inline-flex h-10 items-center rounded-xl bg-[#C8E06A] px-4 text-[13px] font-semibold text-[#1E201D] disabled:opacity-50"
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
                        className="inline-flex h-10 items-center rounded-xl bg-[#1E201D] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
                      >
                        Відхилити
                      </button>
                      <Link
                        href={`/admin/listings/${listing.id}`}
                        className="inline-flex h-10 items-center rounded-xl bg-white px-4 text-[13px] font-semibold text-[#313B2A] ring-1 ring-[#1E201D]/12"
                      >
                        Деталі
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showRejectModal && selectedListing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-[22px] bg-white p-6 shadow-2xl">
            <h2 className="text-[18px] font-bold text-[#1E201D]">Відхилити оголошення</h2>
            <p className="mt-2 text-[13px] text-[#313B2A]/75">
              Вкажіть причину. За потреби кошти/пакет буде повернуто.
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Причина відхилення…"
              className="mt-4 h-28 w-full resize-none rounded-2xl border border-[#1E201D]/15 bg-[#EFF4E7]/40 p-3 text-[14px] text-[#1E201D] outline-none focus:border-[#313B2A]"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void handleRejectConfirm()}
                disabled={actionLoading || !rejectionReason.trim()}
                className="flex-1 rounded-xl bg-[#1E201D] py-2.5 text-[13px] font-semibold text-white disabled:opacity-50"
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
                className="flex-1 rounded-xl bg-white py-2.5 text-[13px] font-semibold text-[#313B2A] ring-1 ring-[#1E201D]/12"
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
        <div className="flex min-h-[40vh] items-center justify-center text-[#313B2A]">
          Завантаження…
        </div>
      }
    >
      <MarketplaceModerationInner />
    </Suspense>
  );
}
