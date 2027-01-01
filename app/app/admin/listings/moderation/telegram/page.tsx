'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
  user: {
    id: number;
    telegramId: string | null;
    username: string | null;
    firstName: string | null;
    lastName: string | null;
  };
}

export default function TelegramModerationPage() {
  const router = useRouter();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchListings();
  }, []);

  const fetchListings = async () => {
    try {
      const response = await fetch('/api/admin/moderation/telegram?status=pending');
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('Failed to fetch listings:', errorData.error);
        setListings([]);
        setError('Не вдалося завантажити чергу Telegram');
        return;
      }
      
      const data = await response.json();
      setListings(data.listings || []);
      setError('');
    } catch (error) {
      console.error('Error fetching listings:', error);
      setListings([]);
      setError('Помилка підключення до сервера');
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
      const response = await fetch('/api/admin/moderation/telegram', {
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
      const response = await fetch('/api/admin/moderation/telegram', {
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
        alert('Оголошення відхилено');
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

  // Для Telegram оголошень images містить file_id з Telegram, які не можна відобразити напряму
  // Потрібно використовувати Telegram Bot API для отримання фото
  // Поки що показуємо placeholder
  const getImageUrl = (images: string) => {
    // Telegram file_id не можна використовувати як URL
    // Тут можна додати API endpoint для отримання фото через Telegram Bot API
    return '/images/mini-logo-placeholder.png';
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">
            Модерація оголошень
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">
            Канал / бот
          </h1>
          <p className="mt-1 text-sm text-[#787774]">
            У черзі:{' '}
            <span className="font-semibold tabular-nums text-[#1A1A1A]">{listings.length}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/listings/moderation"
            className="rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#2F3437]"
          >
            Черга
          </Link>
          <Link
            href="/admin/listings/moderation/marketplace"
            className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
          >
            Marketplace
          </Link>
        </div>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}

      {listings.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#EAEAEA] bg-white px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-[#1A1A1A]">
            Немає оголошень на модерації
          </h2>
          <p className="mt-1 text-sm text-[#787774]">Всі оголошення з Telegram бота перевірено</p>
        </div>
      ) : (
        <div className="space-y-3">
          {listings.map((listing) => (
            <div key={listing.id} className="overflow-hidden rounded-lg border border-[#EAEAEA] bg-white">
              <div className="p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:gap-5">
                  <div className="flex h-28 w-full shrink-0 flex-col items-center justify-center rounded-md border border-dashed border-[#EAEAEA] bg-[#F7F6F3] sm:w-28">
                    <span className="px-2 text-center text-[11px] text-[#787774]">
                      Telegram фото
                      <br />
                      (file_id)
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-3">
                      <h3 className="text-base font-semibold text-[#1A1A1A]">
                        {listing.title}
                      </h3>
                      <p className="mt-1 text-sm font-medium tabular-nums text-[#1A1A1A]">
                        {listing.price} {listing.currency || 'EUR'}
                      </p>
                      <p className="mt-2 line-clamp-2 text-sm text-[#787774]">
                        {(listing.description || '').substring(0, 200)}
                        {(listing.description || '').length > 200 && '...'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2 text-sm text-[#1A1A1A] sm:grid-cols-2">
                      <div>
                        <span className="text-[#787774]">Джерело:</span>
                        <span className="ml-2 font-medium text-[#1A1A1A]">
                          Telegram бот
                        </span>
                      </div>
                      <div>
                        <span className="text-[#787774]">Категорія:</span>
                        <span className="ml-2 font-medium text-[#1A1A1A]">{listing.category}</span>
                      </div>
                      <div>
                        <span className="text-[#787774]">Локація:</span>
                        <span className="ml-2 font-medium text-[#1A1A1A]">{listing.location || 'Не вказано'}</span>
                      </div>
                      <div>
                        <span className="text-[#787774]">Користувач:</span>
                        <span className="ml-2 font-medium text-[#1A1A1A]">
                          {listing.user.firstName || ''} {listing.user.lastName || ''}
                          {listing.user.username && ` (@${listing.user.username})`}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#787774]">Створено:</span>
                        <span className="ml-2 font-medium text-[#1A1A1A]">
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

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleApprove(listing)}
                        disabled={actionLoading}
                        className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                      >
                        Схвалити
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectClick(listing)}
                        disabled={actionLoading}
                        className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437] disabled:opacity-50"
                      >
                        Відхилити
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showRejectModal && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#EAEAEA] bg-white p-5">
            <h2 className="text-base font-semibold text-[#1A1A1A]">Відхилити оголошення</h2>
            <p className="mt-1 text-sm text-[#787774]">Вкажіть причину відхилення.</p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Причина відхилення..."
              className="mt-4 h-28 w-full resize-none rounded-md border border-[#EAEAEA] p-3 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={handleRejectConfirm}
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
      )}
    </div>
  );
}
