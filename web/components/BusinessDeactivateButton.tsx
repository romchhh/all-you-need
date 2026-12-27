'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Row = { id: number; title: string; locked: boolean };

export function BusinessDeactivateButton({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState('');

  async function openDialog() {
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/business-profile/deactivate');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (uk ? 'Не вдалося відкрити' : 'Не удалось открыть'));
        return;
      }
      const listings = Array.isArray(data.listings) ? (data.listings as Row[]) : [];
      setRows(listings);
      setSelected(listings.filter((row) => !row.locked).map((row) => row.id));
      setOpen(true);
    } finally {
      setBusy(false);
    }
  }

  async function deactivate() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/business-profile/deactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moveListingIds: selected }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (uk ? 'Не вдалося призупинити' : 'Не удалось приостановить'));
        return;
      }
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => void openDialog()}
        className="inline-flex w-full items-center justify-center rounded-full border border-red-200 px-4 py-2.5 text-[13px] font-semibold text-red-600 disabled:opacity-60"
      >
        {uk ? 'Призупинити бізнес-профіль' : 'Приостановить бизнес-профиль'}
      </button>
      {error ? <p className="mt-2 text-[12px] text-red-600">{error}</p> : null}
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center">
          <button
            type="button"
            className="absolute inset-0"
            aria-label={uk ? 'Скасувати' : 'Отмена'}
            onClick={() => setOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-[28px] bg-white p-5 shadow-[0_24px_60px_rgba(30,32,29,0.22)]">
            <h3 className="text-[20px] font-bold tracking-tight text-[var(--tg-ink)]">
              {uk ? 'Призупинити профіль' : 'Приостановить профиль'}
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--tg-muted)]">
              {uk
                ? 'Вітрина сховається. Оберіть, які оголошення повернути в особистий профіль. Оголошення з активною бізнес-рекламою залишаться на бізнесі.'
                : 'Витрина скроется. Выберите, какие объявления вернуть в личный профиль. Объявления с активной бизнес-рекламой останутся на бизнесе.'}
            </p>
            {rows.some((row) => !row.locked) ? (
              <div className="mt-3 flex gap-3 text-[12px] font-semibold text-[var(--tg-olive)]">
                <button
                  type="button"
                  onClick={() => setSelected(rows.filter((row) => !row.locked).map((row) => row.id))}
                >
                  {uk ? 'Обрати всі' : 'Выбрать все'}
                </button>
                <button type="button" onClick={() => setSelected([])}>
                  {uk ? 'Зняти вибір' : 'Снять выбор'}
                </button>
              </div>
            ) : null}
            <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto">
              {rows.length === 0 ? (
                <p className="text-[13px] text-[var(--tg-muted)]">
                  {uk ? 'Бізнес-оголошень немає.' : 'Бизнес-объявлений нет.'}
                </p>
              ) : (
                rows.map((row) => (
                  <label
                    key={row.id}
                    className="tg-check-row w-full rounded-xl px-2 py-1.5 text-[13px] text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
                  >
                    <input
                      type="checkbox"
                      disabled={row.locked}
                      checked={row.locked ? false : selected.includes(row.id)}
                      onChange={() =>
                        setSelected((prev) =>
                          prev.includes(row.id) ? prev.filter((id) => id !== row.id) : [...prev, row.id],
                        )
                      }
                    />
                    <span>
                      {row.title}
                      {row.locked ? (
                        <span className="mt-0.5 block text-[11px] text-[var(--tg-muted)]">
                          {uk ? 'Активна реклама — залишиться на бізнесі' : 'Активная реклама — останется на бизнесе'}
                        </span>
                      ) : null}
                    </span>
                  </label>
                ))
              )}
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-[var(--tg-border)] text-[13px] font-semibold"
              >
                {uk ? 'Скасувати' : 'Отмена'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void deactivate()}
                className="tg-btn-lime h-11 flex-1 justify-center text-[13px] disabled:opacity-60"
              >
                {uk ? 'Призупинити' : 'Приостановить'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
