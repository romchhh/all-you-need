'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminToast, type AdminToastState } from '@/components/admin/AdminToast';

type Profile = {
  id: number;
  businessName: string;
  description: string;
  city: string;
  category: string;
  subcategory: string | null;
  logo: string | null;
  coverImage: string | null;
  phone: string | null;
  telegram: string | null;
  website: string | null;
  instagram: string | null;
  plan: string | null;
  submittedAt: string;
  user: {
    id: number;
    telegramId: string | null;
    username: string | null;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  };
};

function imageUrl(path: string | null): string {
  if (!path) return '/images/mini-logo-placeholder.png';
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  const clean = path.split('?')[0] || '';
  const withoutSlash = clean.startsWith('/') ? clean.slice(1) : clean;
  return withoutSlash ? `/api/images/${withoutSlash}` : '/images/mini-logo-placeholder.png';
}

export default function BusinessModerationPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [toast, setToast] = useState<AdminToastState>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
  }, []);

  const fetchProfiles = useCallback(async (nextOffset = 0, append = false) => {
    try {
      const qs = new URLSearchParams({
        limit: '50',
        offset: String(nextOffset),
      });
      const response = await fetch(`/api/admin/moderation/businesses?${qs}`);
      if (!response.ok) {
        if (!append) setProfiles([]);
        setError('Не вдалося завантажити чергу бізнес-профілів');
        return;
      }
      const data = await response.json();
      const next = data.profiles || [];
      setProfiles((prev) => (append ? [...prev, ...next] : next));
      setTotal(Number(data.total || next.length));
      setHasMore(Boolean(data.hasMore));
      setOffset(nextOffset + next.length);
      setError('');
    } catch {
      if (!append) setProfiles([]);
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProfiles(0, false);
  }, [fetchProfiles]);

  const handleApprove = async (profile: Profile) => {
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/moderation/businesses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessProfileId: profile.id, action: 'approve' }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setProfiles((prev) => prev.filter((p) => p.id !== profile.id));
        setTotal((prev) => Math.max(0, prev - 1));
        showToast('Бізнес-профіль схвалено', 'success');
      } else {
        showToast(data.error || 'Не вдалося схвалити', 'error');
      }
    } catch {
      showToast('Помилка мережі при схваленні', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectConfirm = async () => {
    if (!selected || !rejectionReason.trim()) return;
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/moderation/businesses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessProfileId: selected.id,
          action: 'reject',
          reason: rejectionReason.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setProfiles((prev) => prev.filter((p) => p.id !== selected.id));
        setTotal((prev) => Math.max(0, prev - 1));
        setShowRejectModal(false);
        setSelected(null);
        setRejectionReason('');
        showToast('Бізнес-профіль відхилено', 'success');
      } else {
        showToast(data.error || 'Не вдалося відхилити', 'error');
      }
    } catch {
      showToast('Помилка мережі при відхиленні', 'error');
    } finally {
      setActionLoading(false);
    }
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
            Модерація оголошень · Бізнеси
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">
            Бізнес-профілі
          </h1>
          <p className="mt-1 text-sm text-[#787774]">
            У черзі: <span className="font-semibold tabular-nums text-[#1A1A1A]">{total}</span>
          </p>
        </div>
        <Link
          href="/admin/listings/moderation"
          className="rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#2F3437]"
        >
          Черга
        </Link>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}

      {profiles.length === 0 && !error ? (
        <div className="rounded-lg border border-dashed border-[#EAEAEA] bg-white px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-[#1A1A1A]">Немає бізнесів на модерації</h2>
          <p className="mt-1 text-sm text-[#787774]">Усі бізнес-профілі перевірено</p>
        </div>
      ) : (
        <div className="space-y-3">
          {profiles.map((profile) => {
            const userLabel = [
              profile.user.firstName,
              profile.user.lastName,
              profile.user.username ? `@${profile.user.username}` : null,
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <article key={profile.id} className="rounded-lg border border-[#EAEAEA] bg-white p-4">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <img
                    src={imageUrl(profile.logo || profile.coverImage)}
                    alt=""
                    className="h-28 w-full shrink-0 rounded-md object-cover sm:h-28 sm:w-28"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/images/mini-logo-placeholder.png';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-[#1A1A1A]">{profile.businessName}</h3>
                      <span className="rounded bg-[#F0EFEC] px-2 py-0.5 text-[11px] font-medium text-[#787774]">
                        {profile.plan === 'business_pro' ? 'Business Pro' : 'Business'}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-3 text-sm text-[#787774]">{profile.description}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#787774]">
                      <span>{profile.category}</span>
                      <span>{profile.city}</span>
                      <span>{userLabel || profile.user.email || 'Користувач'}</span>
                      <span>
                        {new Date(profile.submittedAt).toLocaleString('uk-UA', {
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
                        onClick={() => void handleApprove(profile)}
                        disabled={actionLoading}
                        className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                      >
                        Схвалити
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(profile);
                          setRejectionReason('');
                          setShowRejectModal(true);
                        }}
                        disabled={actionLoading}
                        className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437] disabled:opacity-50"
                      >
                        Відхилити
                      </button>
                      <Link
                        href={`/admin/users/${profile.user.id}`}
                        className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium text-[#2F3437]"
                      >
                        Користувач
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
              onClick={() => void fetchProfiles(offset, true)}
              className="w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#1A1A1A]"
            >
              Показати ще
            </button>
          ) : null}
        </div>
      )}

      {showRejectModal && selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#EAEAEA] bg-white p-5">
            <h2 className="text-base font-semibold text-[#1A1A1A]">Відхилити бізнес-профіль</h2>
            <p className="mt-1 text-sm text-[#787774]">
              Вкажіть причину. Власник побачить її в кабінеті.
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
                  setSelected(null);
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
