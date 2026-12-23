'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { cityLabel, searchCityOptions } from '@/lib/cities';

export function CitySearchField({
  value,
  onChange,
  lang,
  label,
  required,
}: {
  value: string;
  onChange: (city: string) => void;
  lang: string;
  label?: string;
  required?: boolean;
}) {
  const listId = useId();
  const uk = lang === 'uk';
  const [query, setQuery] = useState(value ? cityLabel(value, lang === 'uk' ? 'uk' : 'ru') : '');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(value ? cityLabel(value, uk ? 'uk' : 'ru') : '');
  }, [value, uk]);

  const options = useMemo(() => searchCityOptions(query, 16), [query]);

  function pick(city: string) {
    onChange(city);
    setQuery(cityLabel(city, uk ? 'uk' : 'ru'));
    setOpen(false);
  }

  return (
    <label className="relative block">
      {label ? <span className="tg-field-label">{label}</span> : null}
      <input
        value={query}
        required={required}
        autoComplete="off"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        placeholder={uk ? 'Почніть вводити місто' : 'Начните вводить город'}
        className="tg-field"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onBlur={() => {
          window.setTimeout(() => {
            const typed = query.trim();
            if (!typed) {
              setOpen(false);
              return;
            }
            const exact = options.find(
              (city) =>
                city.toLowerCase() === typed.toLowerCase() ||
                cityLabel(city, uk ? 'uk' : 'ru').toLowerCase() === typed.toLowerCase(),
            );
            pick(exact || typed);
          }, 120);
        }}
      />
      {open ? (
        <ul
          id={listId}
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-2xl border border-[var(--tg-border)] bg-white py-1 shadow-lg"
        >
          {options.length === 0 ? (
            <li className="px-3 py-2 text-[13px] text-[var(--tg-muted)]">
              {uk ? 'Немає збігів' : 'Нет совпадений'}
            </li>
          ) : (
            options.map((city) => (
              <li key={city}>
                <button
                  type="button"
                  className={`block w-full px-3 py-2 text-left text-[13px] hover:bg-[var(--tg-surface)] ${
                    city === value ? 'font-semibold text-[var(--tg-olive)]' : 'text-[var(--tg-ink)]'
                  }`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(city)}
                >
                  {cityLabel(city, uk ? 'uk' : 'ru')}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </label>
  );
}
