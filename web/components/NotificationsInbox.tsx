'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { withLang } from '@/lib/locale-path';

type Item = {
  id: number;
  type: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export function NotificationsInbox({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/notifications');
      const data = await res.json().catch(() => ({ items: [] }));
      if (!res.ok) {
        setError(uk ? 'Не вдалося завантажити сповіщення' : 'Не удалось загрузить уведомления');
        setItems([]);
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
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

  async function markAll() {
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    setItems((prev) => prev.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
  }

  async function openItem(item: Item) {
    if (!item.readAt) {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      });
    }
  }

  if (loading) {
    return (
      <p className="text-[13px] text-[var(--tg-muted)]">
        {uk ? 'Завантажуємо сповіщення…' : 'Загружаем уведомления…'}
      </p>
    );
  }

  if (error) {
    return (
      <div className="rounded-[22px] bg-[var(--tg-surface)] px-4 py-10 text-center">
        <p className="text-[14px] text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 text-[13px] font-semibold text-[var(--tg-olive)] hover:underline"
        >
          {uk ? 'Спробувати ще' : 'Попробовать снова'}
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="rounded-[22px] bg-[var(--tg-surface)] px-4 py-12 text-center text-[14px] text-[var(--tg-muted)]">
        {uk ? 'Поки немає сповіщень' : 'Пока нет уведомлений'}
      </p>
    );
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => void markAll()}
          className="text-[13px] font-semibold text-[var(--tg-olive)] hover:underline"
        >
          {uk ? 'Позначити всі як прочитані' : 'Отметить все как прочитанные'}
        </button>
      </div>
      <div className="space-y-2.5">
        {items.map((item) => {
          const unread = !item.readAt;
          const href = item.href ? withLang(item.href, lang) : withLang('/profile', lang);
          return (
            <Link
              key={item.id}
              href={href}
              onClick={() => void openItem(item)}
              className={`block rounded-2xl border px-4 py-3.5 ${
                unread
                  ? 'border-[var(--tg-olive)]/25 bg-[var(--tg-lime-soft)]/50'
                  : 'border-[var(--tg-border)] bg-white'
              }`}
            >
              <p className="text-[14px] font-semibold text-[var(--tg-ink)]">{item.title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--tg-muted)]">{item.body}</p>
              <p className="mt-2 text-[11px] text-[var(--tg-muted)]">
                {new Date(item.createdAt).toLocaleString(uk ? 'uk-UA' : 'ru-RU')}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
