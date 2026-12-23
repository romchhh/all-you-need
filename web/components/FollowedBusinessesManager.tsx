'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { businessHref } from '@/lib/urls';
import { withLang } from '@/lib/locale-path';

type Row = {
  id: number;
  name: string;
  city: string;
};

export function FollowedBusinessesManager({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');

  async function load() {
    const res = await fetch('/api/business-follows');
    if (!res.ok) {
      setError(uk ? 'Не вдалося завантажити' : 'Не удалось загрузить');
      return;
    }
    const data = await res.json();
    setRows(data.businesses || []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function unfollow(id: number) {
    await fetch(`/api/business/${id}/follow`, { method: 'POST' });
    await load();
  }

  if (error) return <p className="text-[13px] text-red-600">{error}</p>;

  if (!rows.length) {
    return (
      <p className="text-[14px] text-[var(--tg-muted)]">
        {uk
          ? 'Поки немає підписок на бізнеси. Відкрийте профіль компанії і натисніть «Підписатися».'
          : 'Пока нет подписок на бизнесы. Откройте профиль компании и нажмите «Подписаться».'}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-[var(--tg-border)] rounded-[22px] border border-[var(--tg-border)] bg-white">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <Link
            href={withLang(businessHref(row.id, row.name), lang)}
            className="min-w-0"
          >
            <span className="block truncate text-[14px] font-semibold text-[var(--tg-ink)] hover:underline">
              {row.name}
            </span>
            <span className="text-[12px] text-[var(--tg-muted)]">{row.city}</span>
          </Link>
          <button
            type="button"
            onClick={() => void unfollow(row.id)}
            className="shrink-0 text-[12px] font-medium text-red-600 hover:underline"
          >
            {uk ? 'Відписатися' : 'Отписаться'}
          </button>
        </li>
      ))}
    </ul>
  );
}
