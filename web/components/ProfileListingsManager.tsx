'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { ListingCard } from '@/components/ListingCard';
import { ListingPromoButtons } from '@/components/ListingPromoButtons';
import type { WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';

function statusBadge(status: string | undefined, uk: boolean) {
  const map: Record<string, { label: string; className: string }> = {
    active: {
      label: uk ? 'Активне' : 'Активное',
      className: 'bg-[var(--tg-lime-soft)] text-[var(--tg-ink)]',
    },
    approved: {
      label: uk ? 'Активне' : 'Активное',
      className: 'bg-[var(--tg-lime-soft)] text-[var(--tg-ink)]',
    },
    pending_moderation: {
      label: uk ? 'На модерації' : 'На модерации',
      className: 'bg-[var(--tg-surface)] text-[var(--tg-olive)] ring-1 ring-[var(--tg-olive)]/20',
    },
    sold: {
      label: uk ? 'Продано' : 'Продано',
      className: 'bg-[var(--tg-header)]/8 text-[var(--tg-header)]',
    },
    deactivated: {
      label: uk ? 'Зняте' : 'Снято',
      className: 'bg-[var(--tg-surface)] text-[var(--tg-muted)]',
    },
    rejected: {
      label: uk ? 'Відхилено' : 'Отклонено',
      className: 'bg-red-50 text-red-700',
    },
    expired: {
      label: uk ? 'Закінчилось' : 'Истекло',
      className: 'bg-amber-50 text-amber-800',
    },
  };
  return (
    map[status || ''] || {
      label: status || '—',
      className: 'bg-[var(--tg-surface)] text-[var(--tg-muted)]',
    }
  );
}

export function ProfileListingsManager({
  listings,
  lang,
  editLabel,
  highlightPromoId,
}: {
  listings: WebListingCard[];
  lang: string;
  editLabel: string;
  highlightPromoId?: number;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function setStatus(id: number, status: string) {
    if (status === 'sold') {
      const ok = window.confirm(
        uk
          ? 'Позначити оголошення як продане? Його знімуть з каталогу.'
          : 'Отметить объявление как проданное? Его снимут с каталога.',
      );
      if (!ok) return;
    }
    if (status === 'deactivated') {
      const ok = window.confirm(
        uk ? 'Зняти оголошення з публікації?' : 'Снять объявление с публикации?',
      );
      if (!ok) return;
    }
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || (uk ? 'Помилка оновлення' : 'Ошибка обновления'));
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Помилка оновлення' : 'Ошибка обновления');
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAutoRenew(id: number, autoRenew: boolean) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}/auto-renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoRenew }),
      });
      if (!res.ok) {
        setError(uk ? 'Не вдалося змінити автопродовження' : 'Не удалось изменить автопродление');
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося змінити автопродовження' : 'Не удалось изменить автопродление');
    } finally {
      setBusyId(null);
    }
  }

  async function reactivate(id: number) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}/reactivate`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.needsPackage
            ? uk
              ? 'Немає пакетів — купіть у гаманці вище'
              : 'Нет пакетов — купите в кошельке выше'
            : data.error || (uk ? 'Не вдалося відновити' : 'Не удалось возобновить'),
        );
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося відновити' : 'Не удалось возобновить');
    } finally {
      setBusyId(null);
    }
  }

  async function removeListing(id: number) {
    const ok = window.confirm(
      uk ? 'Видалити оголошення назавжди?' : 'Удалить объявление навсегда?',
    );
    if (!ok) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || (uk ? 'Не вдалося видалити' : 'Не удалось удалить'));
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося видалити' : 'Не удалось удалить');
    } finally {
      setBusyId(null);
    }
  }

  if (listings.length === 0) return null;

  return (
    <div>
      {error ? (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-600">{error}</p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {listings.map((card) => {
          const badge = statusBadge(card.status, uk);
          const busy = busyId === card.id;
          const isActive = card.status === 'active' || card.status === 'approved';
          const needsReactivate =
            card.status === 'deactivated' ||
            card.status === 'sold' ||
            card.status === 'rejected' ||
            card.status === 'expired';

          return (
            <div key={card.id} className="flex flex-col">
              <div className="relative">
                <ListingCard card={card} hidePublicStatus />
                <span
                  className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                >
                  {badge.label}
                </span>
              </div>

              <div className="mt-2 flex flex-col gap-1.5">
                <Link
                  href={withLang(`/sell/${card.id}`, lang)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--tg-border)] bg-white px-3 py-2 text-[12px] font-semibold text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
                >
                  <Pencil size={12} />
                  {editLabel}
                </Link>

                {isActive ? (
                  <>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setStatus(card.id, 'sold')}
                        className="rounded-full border border-[var(--tg-border)] px-2 py-1.5 text-[11px] font-medium text-[var(--tg-ink)] disabled:opacity-50"
                      >
                        {uk ? 'Продано' : 'Продано'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setStatus(card.id, 'deactivated')}
                        className="rounded-full border border-[var(--tg-border)] px-2 py-1.5 text-[11px] font-medium text-[var(--tg-muted)] disabled:opacity-50"
                      >
                        {uk ? 'Зняти' : 'Снять'}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleAutoRenew(card.id, !card.autoRenew)}
                      className={`rounded-full px-2 py-1.5 text-[11px] font-medium disabled:opacity-50 ${
                        card.autoRenew
                          ? 'bg-[var(--tg-lime-soft)] text-[var(--tg-olive)]'
                          : 'border border-[var(--tg-border)] text-[var(--tg-muted)]'
                      }`}
                    >
                      {card.autoRenew
                        ? uk
                          ? 'Автопродовження: увімк.'
                          : 'Автопродление: вкл.'
                        : uk
                          ? 'Автопродовження'
                          : 'Автопродление'}
                    </button>
                    <ListingPromoButtons listingId={card.id} lang={lang} />
                  </>
                ) : highlightPromoId === card.id ? (
                  <p className="rounded-2xl bg-[var(--tg-surface)] px-2 py-1.5 text-center text-[11px] text-[var(--tg-muted)]">
                    {uk
                      ? 'Реклама стане доступною після модерації'
                      : 'Реклама станет доступна после модерации'}
                  </p>
                ) : null}
                {card.expiresAt && isActive ? (
                  <p className="text-center text-[10px] text-[var(--tg-muted)]">
                    {uk ? 'до ' : 'до '}
                    {new Date(card.expiresAt).toLocaleDateString(uk ? 'uk-UA' : 'ru-RU')}
                  </p>
                ) : null}

                {needsReactivate ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void reactivate(card.id)}
                    className="inline-flex items-center justify-center gap-1 rounded-full bg-[var(--tg-header)] px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50"
                  >
                    <RotateCcw size={12} />
                    {uk ? 'Відновити' : 'Возобновить'}
                  </button>
                ) : null}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeListing(card.id)}
                  className="inline-flex items-center justify-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={12} />
                  {uk ? 'Видалити' : 'Удалить'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
