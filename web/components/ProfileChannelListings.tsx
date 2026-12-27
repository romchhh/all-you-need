'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { withLang } from '@/lib/locale-path';
import { CHANNEL_REFRESH_PRICE } from '@/lib/payments/paymentConstants';
import { ConfirmSheet } from '@/components/ConfirmSheet';

type ChannelItem = {
  id: number;
  title: string;
  status: string;
  paymentStatus: string | null;
  publicationTariff: string | null;
  price: number;
  currency: string | null;
  createdAt: string;
  publishedAt: string | null;
};

export function ProfileChannelListings({ lang }: { lang: string }) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [items, setItems] = useState<ChannelItem[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [payMethod, setPayMethod] = useState<'direct' | 'balance'>('direct');
  const [confirmId, setConfirmId] = useState<number | null>(null);

  function statusLabel(status: string) {
    const ukMap: Record<string, string> = {
      pending: 'На модерації',
      pending_moderation: 'На модерації',
      approved: 'Схвалено',
      published: 'Опубліковано',
      active: 'Активне',
      rejected: 'Відхилено',
      expired: 'Прострочено',
    };
    const ruMap: Record<string, string> = {
      pending: 'На модерации',
      pending_moderation: 'На модерации',
      approved: 'Одобрено',
      published: 'Опубликовано',
      active: 'Активно',
      rejected: 'Отклонено',
      expired: 'Истекло',
    };
    return (uk ? ukMap : ruMap)[status] || status;
  }

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/channel-listings');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(uk ? 'Не вдалося завантажити публікації каналу' : 'Не удалось загрузить публикации канала');
        setItems([]);
        return;
      }
      setItems(data.items || []);
      setError('');
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function refresh(id: number) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/channel-listings/${id}/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod: payMethod, lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
        return;
      }
      if (data.pageUrl) {
        window.location.href = data.pageUrl;
        return;
      }
      router.refresh();
      void load();
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: number) {
    setBusyId(id);
    try {
      await fetch(`/api/channel-listings/${id}`, { method: 'DELETE' });
      void load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)]">
            {uk ? 'Оголошення в каналі' : 'Объявления в канале'}
          </h2>
          <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
            {uk
              ? `Оновлення в каналі — €${CHANNEL_REFRESH_PRICE}`
              : `Обновление в канале — €${CHANNEL_REFRESH_PRICE}`}
          </p>
        </div>
        <Link
          href={withLang('/sell/channel', lang)}
          className="tg-btn-lime inline-flex h-10 px-4 text-[13px]"
        >
          <span className="text-[var(--tg-ink)]">
            {uk ? 'Нове в канал' : 'Новое в канал'}
          </span>
        </Link>
      </div>

      {error ? (
        <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-600">{error}</p>
      ) : null}

      <div className="mt-3 flex gap-3 text-[12px] text-[var(--tg-muted)]">
        <label className="inline-flex items-center gap-1.5">
          <input
            type="radio"
            checked={payMethod === 'direct'}
            onChange={() => setPayMethod('direct')}
          />
          MonoPay
        </label>
        <label className="inline-flex items-center gap-1.5">
          <input
            type="radio"
            checked={payMethod === 'balance'}
            onChange={() => setPayMethod('balance')}
          />
          {uk ? 'З балансу' : 'С баланса'}
        </label>
      </div>

      {loading ? (
        <p className="mt-4 text-[13px] text-[var(--tg-muted)]">{uk ? 'Завантажуємо…' : 'Загружаем…'}</p>
      ) : items.length === 0 ? (
        <p className="mt-4 text-[13px] text-[var(--tg-muted)]">
          {uk ? 'Поки немає публікацій у канал з сайту.' : 'Пока нет публикаций в канал с сайта.'}
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-2 rounded-2xl border border-[var(--tg-border)] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[var(--tg-ink)]">
                  {item.title}
                </p>
                <p className="text-[12px] text-[var(--tg-muted)]">
                  {statusLabel(item.status)} · {item.publicationTariff || 'standard'} ·{' '}
                  {item.paymentStatus || '—'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(item.status === 'approved' ||
                  item.status === 'published' ||
                  item.status === 'active') && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void refresh(item.id)}
                    className="rounded-full border border-[var(--tg-border)] px-3 py-1.5 text-[12px] font-semibold disabled:opacity-50"
                  >
                    {uk ? `Оновити €${CHANNEL_REFRESH_PRICE}` : `Обновить €${CHANNEL_REFRESH_PRICE}`}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => setConfirmId(item.id)}
                  className="rounded-full px-3 py-1.5 text-[12px] font-medium text-red-600 disabled:opacity-50"
                >
                  {uk ? 'Видалити' : 'Удалить'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmSheet
        open={confirmId != null}
        title={uk ? 'Видалити публікацію?' : 'Удалить публикацию?'}
        text={
          uk
            ? 'Оголошення зникне зі списку публікацій у канал.'
            : 'Объявление исчезнет из списка публикаций в канал.'
        }
        confirmLabel={uk ? 'Видалити' : 'Удалить'}
        cancelLabel={uk ? 'Скасувати' : 'Отмена'}
        danger
        busy={busyId != null}
        onClose={() => setConfirmId(null)}
        onConfirm={() => {
          const id = confirmId;
          setConfirmId(null);
          if (id != null) void remove(id);
        }}
      />
    </section>
  );
}
