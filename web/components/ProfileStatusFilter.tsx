'use client';

import { useRouter } from 'next/navigation';
import { withLang } from '@/lib/locale-path';

type FilterItem = { key: string; value: number | null; label: string };

export function ProfileStatusFilter({
  lang,
  current,
  items,
  category = 'all',
}: {
  lang: string;
  current: string;
  items: FilterItem[];
  category?: string;
}) {
  const router = useRouter();

  function hrefFor(status: string) {
    const qs = new URLSearchParams();
    if (status && status !== 'all') qs.set('status', status);
    if (category && category !== 'all') qs.set('category', category);
    const query = qs.toString();
    return `${withLang('/profile', lang)}${query ? `?${query}` : ''}`;
  }

  return (
    <div className="mb-5 flex max-w-full min-w-0 gap-2 overflow-x-auto pb-1 scrollbar-hide">
      {items.map((item) => {
        const active = item.key === current;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => router.push(hrefFor(item.key))}
            className={`tg-chip ${active ? 'tg-chip-on' : ''}`}
          >
            {item.label}
            {item.value != null ? (
              <span className={active ? 'text-[var(--tg-ink)]/70' : 'text-[var(--tg-olive)]/70'}>
                {item.value}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
