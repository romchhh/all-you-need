'use client';

import { useEffect, useState } from 'react';
import { HEADER_CITIES } from '@/lib/cities';

export function CitySubscriptionsManager({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [cities, setCities] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function load() {
    const res = await fetch('/api/city-subscriptions');
    if (!res.ok) {
      setError(uk ? 'Не вдалося завантажити' : 'Не удалось загрузить');
      return;
    }
    const data = await res.json();
    setCities(data.cities || []);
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
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {HEADER_CITIES.map((city) => {
          const on = cities.includes(city.id);
          return (
            <button
              key={city.id}
              type="button"
              disabled={busy === city.id}
              onClick={() => void toggle(city.id)}
              className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-[14px] transition-colors disabled:opacity-50 ${
                on
                  ? 'border-[var(--tg-olive)] bg-[var(--tg-lime-soft)] text-[var(--tg-ink)]'
                  : 'border-[var(--tg-border)] bg-white text-[var(--tg-ink)] hover:border-[var(--tg-olive)]/40'
              }`}
            >
              <span className="font-semibold">{uk ? city.uk : city.ru}</span>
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
