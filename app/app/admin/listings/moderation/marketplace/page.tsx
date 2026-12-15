'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const via = searchParams.get('via') || '';
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchListings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [via]);

  const fetchListings = async () => {
    try {
      const qs = new URLSearchParams({ status: 'pending' });
      if (via === 'web' || via === 'mini_app') qs.set('via', via);
      const response = await fetch(`/api/admin/moderation/marketplace?${qs}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('Failed to fetch listings:', errorData.error);
        setListings([]);
        return;
      }

      const data = await response.json();
      setListings(data.listings || []);
    } catch (error) {
      console.error('Error fetching listings:', error);
      setListings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (listing: Listing) => {
    if (!confirm('Ви впевнені, що хочете схвалити це оголошення?')) {
      return;
    }

    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/moderation/marketplace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          action: 'approve',
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert('Оголошення схвалено');
        fetchListings();
      } else {
        alert(`Помилка: ${data.error}`);
      }
    } catch (error) {
      console.error('Error approving listing:', error);
      alert('Помилка при схваленні оголошення');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectClick = (listing: Listing) => {
    setSelectedListing(listing);
    setShowRejectModal(true);
    setRejectionReason('');
  };

  const handleRejectConfirm = async () => {
    if (!selectedListing) return;
    if (!rejectionReason.trim()) {
      alert('Вкажіть причину відхилення');
      return;
    }

    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/moderation/marketplace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: selectedListing.id,
          action: 'reject',
          reason: rejectionReason,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert('Оголошення відхилено, кошти повернуто');
        setShowRejectModal(false);
        setSelectedListing(null);
        fetchListings();
      } else {
        alert(`Помилка: ${data.error}`);
      }
    } catch (error) {
      console.error('Error rejecting listing:', error);
      alert('Помилка при відхиленні оголошення');
    } finally {
      setActionLoading(false);
    }
  };

  const getImageUrl = (images: string) => {
    try {
      const parsed = JSON.parse(images);
      const image = Array.isArray(parsed) && parsed.length > 0 ? parsed[0] : null;
      if (!image) return '/placeholder.png';
      
      // Використовуємо таку саму логіку як в маркетплейсі
      if (image?.startsWith('http')) {
        return image;
      }
      const cleanPath = image?.split('?')[0] || image;
      const pathWithoutSlash = cleanPath?.startsWith('/') ? cleanPath.slice(1) : cleanPath;
      return pathWithoutSlash ? `/api/images/${pathWithoutSlash}` : '/placeholder.png';
    } catch {
      return '/placeholder.png';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  const viaLabel =
    via === 'web' ? 'Сайт (web)' : via === 'mini_app' ? 'Mini App' : 'Усі джерела МП';

  return (
    <div className="p-1 sm:p-2">
      <div className="mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#313B2A]/60">
              Marketplace
            </p>
            <h1 className="mt-1 text-[28px] font-bold tracking-tight text-[#1E201D]">
              {viaLabel}
            </h1>
            <p className="mt-1 text-[13px] text-[#313B2A]/75">
              На модерації: {listings.length}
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
                  className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                    via === tab.key
                      ? 'bg-[#1E201D] text-[#EFF4E7]'
                      : 'bg-white text-[#313B2A] ring-1 ring-[#1E201D]/10'
                  }`}
                >
                  {tab.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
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
      </div>

      {listings.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-[#1E201D]/15 bg-white px-6 py-14 text-center">
          <h2 className="text-xl font-semibold text-[#1E201D]">Немає оголошень на модерації</h2>
          <p className="mt-2 text-[#313B2A]/70">
            Усі оголошення{via === 'web' ? ' з сайту' : via === 'mini_app' ? ' з Mini App' : ''} перевірено
          </p>
        </div>
      ) : (
        <div className="grid gap-6">
          {listings.map((listing) => (
            <div
              key={listing.id}
              className="overflow-hidden rounded-[22px] border border-[#1E201D]/10 bg-white shadow-sm"
            >
              <div className="p-6">
                <div className="flex gap-6">
                  {/* Зображення */}
                  <div className="flex-shrink-0">
                    <img
                      src={getImageUrl(listing.images)}
                      alt={listing.title}
                      className="w-48 h-48 object-cover rounded-lg"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/placeholder.png';
                      }}
                    />
                  </div>

                  {/* Інформація */}
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-bold text-gray-900">
                            {listing.title}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              listing.createdVia === 'web'
                                ? 'bg-[#E8F0D4] text-[#313B2A]'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {listing.createdVia === 'web' ? 'Сайт' : 'Mini App'}
                          </span>
                        </div>
                        {listing.user?.email ? (
                          <p className="mb-2 text-sm text-gray-500">{listing.user.email}</p>
                        ) : null}
                        <p className="text-2xl font-bold text-blue-600 mb-2">
                          {listing.price} {listing.currency || ''}
                        </p>
                        <p className="text-gray-600 mb-2">
                          {listing.description.substring(0, 200)}
                          {listing.description.length > 200 && '...'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm text-gray-900">
                      <div>
                        <span className="text-gray-500">Джерело:</span>
                        <span className="ml-2 font-medium text-gray-900">
                          🌐 Маркетплейс
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">Категорія:</span>
                        <span className="ml-2 font-medium text-gray-900">{listing.category}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Локація:</span>
                        <span className="ml-2 font-medium text-gray-900">{listing.location || 'Не вказано'}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Користувач:</span>
                        <span className="ml-2 font-medium text-gray-900">
                          {listing.user.firstName || ''} {listing.user.lastName || ''}
                          {listing.user.username && ` (@${listing.user.username})`}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">Створено:</span>
                        <span className="ml-2 font-medium text-gray-900">
                          {new Date(listing.createdAt).toLocaleDateString('uk-UA', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Дії */}
                    <div className="flex gap-3 mt-6">
                      <button
                        onClick={() => handleApprove(listing)}
                        disabled={actionLoading}
                        className="px-6 py-2.5 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors font-medium disabled:opacity-50"
                      >
                        ✅ Схвалити
                      </button>
                      <button
                        onClick={() => handleRejectClick(listing)}
                        disabled={actionLoading}
                        className="px-6 py-2.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium disabled:opacity-50"
                      >
                        ❌ Відхилити
                      </button>
                      <Link
                        href={`/admin/listings/${listing.id}`}
                        className="px-6 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                      >
                        👁️ Переглянути
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Модальне вікно відхилення */}
      {showRejectModal && selectedListing && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              Відхилити оголошення
            </h2>
            <p className="text-gray-600 mb-4">
              Вкажіть причину відхилення. Кошти будуть повернуті користувачу.
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Причина відхилення..."
              className="w-full p-3 border border-gray-300 rounded-lg resize-none h-32 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex gap-3 mt-4">
              <button
                onClick={handleRejectConfirm}
                disabled={actionLoading || !rejectionReason.trim()}
                className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium disabled:opacity-50"
              >
                {actionLoading ? 'Обробка...' : 'Відхилити'}
              </button>
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setSelectedListing(null);
                }}
                disabled={actionLoading}
                className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}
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
