'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DollarSign, Edit2, Eye, Megaphone, RotateCcw, Trash2 } from 'lucide-react';
import { ListingAutoCover } from '@/components/ListingAutoCover';
import { ListingPromoButtons } from '@/components/ListingPromoButtons';
import type { WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';

function statusMeta(status: string | undefined, uk: boolean) {
  const map: Record<string, { label: string; stripe: string; card: string; badge: string }> = {
    active: {
      label: uk ? 'Активне' : 'Активное',
      stripe: '',
      card: 'border-[var(--tg-border)] bg-white',
      badge: '',
    },
    approved: {
      label: uk ? 'Активне' : 'Активное',
      stripe: '',
      card: 'border-[var(--tg-border)] bg-white',
      badge: '',
    },
    pending_moderation: {
      label: uk ? 'На модерації' : 'На модерации',
      stripe: 'bg-amber-500',
      card: 'border-amber-400 bg-amber-50',
      badge: 'bg-amber-600 text-white',
    },
    sold: {
      label: uk ? 'Продано' : 'Продано',
      stripe: 'bg-emerald-600',
      card: 'border-[var(--tg-border)] bg-[var(--tg-surface)]',
      badge: 'bg-emerald-600 text-white',
    },
    deactivated: {
      label: uk ? 'Зняте' : 'Снято',
      stripe: 'bg-orange-500',
      card: 'border-orange-300 bg-orange-50',
      badge: 'bg-orange-600 text-white',
    },
    hidden: {
      label: uk ? 'Зняте' : 'Снято',
      stripe: 'bg-orange-500',
      card: 'border-orange-300 bg-orange-50',
      badge: 'bg-orange-600 text-white',
    },
    rejected: {
      label: uk ? 'Відхилено' : 'Отклонено',
      stripe: 'bg-red-600',
      card: 'border-red-300 bg-red-50',
      badge: 'bg-red-600 text-white',
    },
    expired: {
      label: uk ? 'Закінчилось' : 'Истекло',
      stripe: 'bg-orange-500',
      card: 'border-orange-300 bg-orange-50',
      badge: 'bg-orange-600 text-white',
    },
  };
  return (
    map[status || ''] || {
      label: status || '—',
      stripe: '',
      card: 'border-[var(--tg-border)] bg-white',
      badge: 'bg-[var(--tg-header)] text-white',
    }
  );
}

function formatDate(iso: string | null | undefined, uk: boolean) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(uk ? 'uk-UA' : 'ru-RU');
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
  const [promoOpenId, setPromoOpenId] = useState<number | null>(highlightPromoId ?? null);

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
            : data.needsContact
              ? data.error ||
                (uk
                  ? 'Додайте телефон або Telegram у профілі'
                  : 'Добавьте телефон или Telegram в профиле')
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
      <div className="space-y-3">
        {listings.map((card) => {
          const meta = statusMeta(card.status, uk);
          const busy = busyId === card.id;
          const isActive = card.status === 'active' || card.status === 'approved';
          const isPending = card.status === 'pending_moderation';
          const isSold = card.status === 'sold';
          const isRejected = card.status === 'rejected';
          const isDeactivated =
            card.status === 'deactivated' ||
            card.status === 'hidden' ||
            card.status === 'expired';
          const needsReactivate =
            isDeactivated || isSold || isRejected;
          const muted = !isActive;
          const href = withLang(card.href, lang);

          return (
            <article
              key={card.id}
              className={`relative overflow-hidden rounded-2xl border-2 ${meta.card}`}
            >
              {meta.stripe ? <div className={`absolute inset-x-0 top-0 z-20 h-1 ${meta.stripe}`} /> : null}
              {meta.badge ? (
                <div className="absolute left-3 top-3 z-10">
                  <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${meta.badge}`}>
                    {meta.label}
                  </span>
                </div>
              ) : null}

              <div className={`flex items-start gap-3 p-3 ${meta.badge ? 'pt-12' : ''}`}>
                <div className="flex shrink-0 flex-col items-center gap-1.5">
                  <Link
                    href={href}
                    className="relative h-24 w-24 overflow-hidden rounded-xl bg-[var(--tg-surface)]"
                  >
                    {card.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={card.imageUrl}
                        alt=""
                        className={`h-full w-full object-cover ${muted ? 'opacity-50 grayscale' : ''}`}
                      />
                    ) : (
                      <ListingAutoCover
                        listingId={card.id}
                        title={card.title}
                        description={card.description}
                        category={card.category}
                        subcategory={card.subcategory}
                        size="sm"
                        showTitle={false}
                        layout="fill"
                      />
                    )}
                  </Link>
                  {card.views != null ? (
                    <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--tg-muted)]">
                      <Eye size={12} />
                      {card.views}
                    </span>
                  ) : null}
                </div>

                <div className="min-w-0 flex-1">
                  <Link
                    href={href}
                    className={`line-clamp-2 text-sm font-semibold ${
                      muted ? 'text-[var(--tg-muted)] line-through' : 'text-[var(--tg-ink)]'
                    }`}
                  >
                    {card.title}
                  </Link>
                  <p
                    className={`mt-1 text-base font-bold ${
                      muted ? 'text-[var(--tg-muted)] line-through' : 'text-[var(--tg-ink)]'
                    }`}
                  >
                    {card.priceLabel}
                  </p>
                  {isPending ? (
                    <p className="mt-2 text-sm font-bold text-amber-700">
                      {uk ? 'На модерації' : 'На модерации'}
                    </p>
                  ) : null}
                  {isSold ? (
                    <p className="mt-2 text-sm font-bold text-emerald-700">
                      {uk ? 'Продано' : 'Продано'}
                    </p>
                  ) : null}
                  {isDeactivated && !isPending ? (
                    <p className="mt-2 text-sm font-bold text-orange-700">{meta.label}</p>
                  ) : null}
                  {isRejected ? (
                    <p className="mt-2 text-sm font-bold text-red-700">{meta.label}</p>
                  ) : null}
                  {isRejected && card.rejectionReason ? (
                    <p className="mt-1 text-[12px] leading-snug text-red-700">
                      {uk ? 'Причина: ' : 'Причина: '}
                      {card.rejectionReason}
                    </p>
                  ) : null}
                  <p className="mt-2 text-[11px] text-[var(--tg-muted)]">
                    {card.city}
                    {card.timeAgo ? ` · ${card.timeAgo}` : ''}
                  </p>
                  {card.expiresAt && isActive ? (
                    <p className="mt-0.5 text-[11px] text-[var(--tg-muted)]">
                      {uk ? 'Діє до ' : 'Действует до '}
                      {formatDate(card.expiresAt, uk)}
                    </p>
                  ) : null}
                  {isActive ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleAutoRenew(card.id, !card.autoRenew)}
                      className="mt-2 text-[11px] font-medium text-[var(--tg-olive)] disabled:opacity-50"
                    >
                      {card.autoRenew
                        ? uk
                          ? 'Автопродовження: увімк.'
                          : 'Автопродление: вкл.'
                        : uk
                          ? 'Автопродовження: вимк.'
                          : 'Автопродление: выкл.'}
                    </button>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-col gap-2 self-start">
                  {!isSold ? (
                    isPending ? (
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--tg-border)] text-[var(--tg-muted)] opacity-60"
                        title={
                          uk
                            ? 'Не можна редагувати під час модерації'
                            : 'Нельзя редактировать во время модерации'
                        }
                      >
                        <Edit2 size={14} />
                      </span>
                    ) : (
                      <Link
                        href={withLang(`/sell/${card.id}`, lang)}
                        aria-label={editLabel}
                        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--tg-olive)] text-[var(--tg-olive)] hover:bg-[var(--tg-lime-soft)]"
                      >
                        <Edit2 size={14} />
                      </Link>
                    )
                  ) : null}
                  {!isSold && !isPending && !isRejected ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void setStatus(card.id, 'sold')}
                      aria-label={uk ? 'Продано' : 'Продано'}
                      className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--tg-olive)] text-[var(--tg-olive)] hover:bg-[var(--tg-lime-soft)] disabled:opacity-50"
                    >
                      <DollarSign size={14} />
                    </button>
                  ) : null}
                </div>
              </div>

              {!isSold ? (
                <div className="space-y-2 px-3 pb-3">
                  {needsReactivate ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void reactivate(card.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--tg-border)] py-2.5 text-sm font-semibold text-[var(--tg-ink)] disabled:opacity-50"
                    >
                      <RotateCcw size={16} />
                      {uk ? 'Відновити' : 'Возобновить'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        setPromoOpenId((id) => (id === card.id ? null : card.id))
                      }
                      className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold ${
                        isPending
                          ? 'border-2 border-[var(--tg-border)] text-[var(--tg-muted)]'
                          : 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
                      }`}
                    >
                      <Megaphone size={16} />
                      {isPending
                        ? uk
                          ? 'Реклама після модерації'
                          : 'Реклама после модерации'
                        : uk
                          ? 'Рекламувати'
                          : 'Рекламировать'}
                    </button>
                  )}
                  {promoOpenId === card.id && isActive ? (
                    <ListingPromoButtons listingId={card.id} lang={lang} />
                  ) : null}
                  <div className="flex items-center justify-between px-1 pt-0.5">
                    {isActive ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setStatus(card.id, 'deactivated')}
                        className="text-[12px] font-medium text-[var(--tg-muted)] disabled:opacity-50"
                      >
                        {uk ? 'Зняти з публікації' : 'Снять с публикации'}
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void removeListing(card.id)}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-red-600 disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                      {uk ? 'Видалити' : 'Удалить'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end px-3 pb-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeListing(card.id)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-red-600 disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    {uk ? 'Видалити' : 'Удалить'}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
