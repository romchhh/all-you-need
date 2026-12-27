'use client';

import { useEffect, useState } from 'react';
import { HEADER_CITIES, cityLabel } from '@/lib/cities';
import { CitySearchField } from '@/components/CitySearchField';

export function CitySubscriptionsManager({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [cities, setCities] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [extraCity, setExtraCity] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/city-subscriptions');
      if (!res.ok) {
        setError(uk ? 'Не вдалося завантажити' : 'Не удалось загрузить');
        return;
      }
      const data = await res.json();
      setCities(data.cities || []);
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

  async function toggle(cityId: string) {
    setBusy(cityId);
    setError('');
    try {
      const subscribed = cities.includes(cityId);
      const res = await fetch(
        subscribed
          ? `/api/city-subscriptions?city=${encodeURIComponent(cityId)}`
          : '/api/city-subscriptions',
        subscribed
          ? { method: 'DELETE' }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ city: cityId }),
            },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
        return;
      }
      await load();
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      {error ? (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-600">{error}</p>
      ) : null}
      {loading ? (
        <p className="mb-4 text-[13px] text-[var(--tg-muted)]">{uk ? 'Завантажуємо…' : 'Загружаем…'}</p>
      ) : null}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <CitySearchField
            value={extraCity}
            onChange={setExtraCity}
            lang={lang}
            label={uk ? 'Інше місто' : 'Другой город'}
          />
        </div>
        <button
          type="button"
          disabled={!extraCity || busy === extraCity}
          onClick={() => void toggle(extraCity)}
          className="h-11 rounded-full bg-[var(--tg-lime)] px-4 text-[13px] font-semibold text-[var(--tg-ink)] disabled:opacity-50"
        >
          {cities.includes(extraCity) ? (uk ? 'Прибрати' : 'Убрать') : uk ? 'Додати місто' : 'Добавить город'}
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from(new Set([...HEADER_CITIES.map((city) => city.id), ...cities])).map((cityId) => {
          const known = HEADER_CITIES.find((city) => city.id === cityId);
          const on = cities.includes(cityId);
          return (
            <button
              key={cityId}
              type="button"
              disabled={busy === cityId}
              onClick={() => void toggle(cityId)}
              className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-[14px] transition-colors disabled:opacity-50 ${
                on
                  ? 'border-[var(--tg-olive)] bg-[var(--tg-lime-soft)] text-[var(--tg-ink)]'
                  : 'border-[var(--tg-border)] bg-white text-[var(--tg-ink)] hover:border-[var(--tg-olive)]/40'
              }`}
            >
              <span className="font-semibold">
                {known ? (uk ? known.uk : known.ru) : cityLabel(cityId, uk ? 'uk' : 'ru')}
              </span>
              <span className="text-[12px] font-medium text-[var(--tg-muted)]">
                {on ? (uk ? 'Увімкнено' : 'Вкл') : uk ? 'Додати' : 'Добавить'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
