'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  ALL_GERMANY_CITY,
  HEADER_CITIES,
  cityLabel,
  searchCityOptions,
} from '@/lib/cities';

export function CityPickerPanel({
  city,
  lang,
  onSelect,
  tone = 'dark',
}: {
  city: string;
  lang: 'ru' | 'uk';
  onSelect: (cityId: string) => void;
  tone?: 'dark' | 'light';
}) {
  const [query, setQuery] = useState('');
  const options = useMemo(() => {
    if (!query.trim()) return [ALL_GERMANY_CITY.id, ...HEADER_CITIES.map((item) => item.id)];
    return searchCityOptions(query, 20);
  }, [query]);
  const dark = tone === 'dark';

  return (
    <div>
      <label
        className={`mb-2 flex h-10 items-center gap-2 rounded-full px-3 ${
          dark ? 'bg-white/10' : 'border border-[var(--tg-border)] bg-white'
        }`}
      >
        <Search size={14} className={dark ? 'text-white/60' : 'text-[var(--tg-muted)]'} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={lang === 'uk' ? 'Пошук міста' : 'Поиск города'}
          className={`min-w-0 flex-1 bg-transparent text-[13px] outline-none ${
            dark ? 'text-white placeholder:text-white/45' : 'text-[var(--tg-ink)] placeholder:text-[var(--tg-muted)]'
          }`}
        />
      </label>
      <div className="max-h-72 overflow-auto">
        {options.length === 0 ? (
          <p className={`px-3 py-2 text-[13px] ${dark ? 'text-white/60' : 'text-[var(--tg-muted)]'}`}>
            {lang === 'uk' ? 'Місто не знайдено. Спробуйте назву або індекс.' : 'Город не найден. Попробуйте название или индекс.'}
          </p>
        ) : null}
        {options.map((id) => {
          const active = id === city;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`block w-full rounded-xl px-3 py-2 text-left text-[13px] ${
                dark
                  ? active
                    ? 'text-[var(--tg-lime)]'
                    : 'text-white hover:bg-white/5'
                  : active
                    ? 'bg-[var(--tg-lime-soft)] font-semibold text-[var(--tg-olive)]'
                    : 'text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]'
              }`}
            >
              {cityLabel(id, lang)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
