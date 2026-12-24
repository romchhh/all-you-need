'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { withLang } from '@/lib/locale-path';

type FilterItem = { key: string; value: number | null; label: string };

export function ProfileStatusFilter({
  lang,
  current,
  items,
}: {
  lang: string;
  current: string;
  items: FilterItem[];
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = items.find((item) => item.key === current) || items[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <div ref={rootRef} className="relative mb-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl border border-[var(--tg-border)] bg-white px-4 py-3 text-left"
      >
        <span className="text-sm font-medium text-[var(--tg-ink)]">
          {selected?.label || (uk ? 'Всі статуси' : 'Все статусы')}
          {selected?.value != null ? (
            <span className="ml-2 tabular-nums text-[var(--tg-muted)]">{selected.value}</span>
          ) : null}
        </span>
        <ChevronDown
          size={16}
          className={`text-[var(--tg-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-[var(--tg-border)] bg-white shadow-lg">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setOpen(false);
                router.push(`${withLang('/profile', lang)}?status=${item.key}`);
              }}
              className={`flex w-full items-center justify-between border-b border-[var(--tg-border)] px-4 py-3 text-left text-sm last:border-b-0 ${
                item.key === current
                  ? 'bg-[var(--tg-lime-soft)] font-semibold text-[var(--tg-ink)]'
                  : 'text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]'
              }`}
            >
              <span>{item.label}</span>
              <span className="text-[var(--tg-muted)]">
                {item.value != null ? item.value : ''}
                {item.key === current ? ' ✓' : ''}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
