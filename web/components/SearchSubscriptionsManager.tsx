'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { withLang } from '@/lib/locale-path';

type Row = { queryKey: string; queryText: string; mode: string };

export function SearchSubscriptionsManager({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/search-subscriptions');
      if (!res.ok) {
        setError(uk ? 'Не вдалося завантажити' : 'Не удалось загрузить');
        return;
      }
      const data = await res.json();
      setRows(data.subscriptions || []);
      setError('');
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function remove(query: string, mode: string) {
    await fetch(
      `/api/search-subscriptions?query=${encodeURIComponent(query)}&mode=${encodeURIComponent(mode)}`,
      { method: 'DELETE' },
    );
    await load();
  }

  if (loading) {
    return <p className="text-[13px] text-[var(--tg-muted)]">{uk ? 'Завантажуємо…' : 'Загружаем…'}</p>;
  }

  if (error) {
    return <p className="text-[13px] text-red-600">{error}</p>;
  }

  if (!rows.length) {
    return (
      <p className="text-[14px] text-[var(--tg-muted)]">
        {uk
          ? 'Поки немає підписок на пошук. Відкрийте результати пошуку і натисніть «Стежити за пошуком».'
          : 'Пока нет подписок на поиск. Откройте результаты поиска и нажмите «Следить за поиском».'}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-[var(--tg-border)] rounded-[22px] border border-[var(--tg-border)] bg-white">
      {rows.map((row) => (
        <li key={`${row.mode}-${row.queryKey}`} className="flex items-center justify-between gap-3 px-4 py-3">
          <Link
            href={withLang(
              `/search?q=${encodeURIComponent(row.queryText)}${row.mode === 'businesses' ? '&entity=businesses' : ''}`,
              lang,
            )}
            className="min-w-0 truncate text-[14px] font-semibold text-[var(--tg-ink)] hover:underline"
          >
            {row.queryText}
          </Link>
          <button
            type="button"
            onClick={() => void remove(row.queryText, row.mode)}
            className="shrink-0 text-[12px] font-medium text-red-600 hover:underline"
          >
            {uk ? 'Прибрати' : 'Убрать'}
          </button>
        </li>
      ))}
    </ul>
  );
}
