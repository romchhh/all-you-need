'use client';

import { useEffect, useState } from 'react';
import type { AnalyticsTrackingConfig } from '@/constants/analyticsEvents';
import { DEFAULT_ANALYTICS_TRACKING_CONFIG } from '@/constants/analyticsEvents';

type TestResult = {
  name: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  latencyMs: number;
};

const TOGGLE_LABELS: Array<{ key: keyof AnalyticsTrackingConfig; label: string }> = [
  { key: 'trackCategoryClicks', label: 'Кліки по категоріях / підкатегоріях' },
  { key: 'trackContactSeller', label: 'Кнопка «Написати продавцю»' },
  { key: 'trackSearch', label: 'Пошук' },
  { key: 'trackFavorites', label: 'Обране' },
  { key: 'trackListingViews', label: 'Перегляди оголошень' },
  { key: 'trackCreateListing', label: 'Створення оголошень' },
  { key: 'trackShare', label: 'Поділитися' },
  { key: 'trackNavigation', label: 'Навігація / місто / онбординг' },
  { key: 'trackPromotions', label: 'Реклама / просування' },
];

function statusTone(status: string) {
  if (status === 'ok') return 'bg-[#EDF3EC] text-[#346538]';
  if (status === 'warning') return 'bg-[#FBF3DB] text-[#956400]';
  return 'bg-[#FDEBEC] text-[#9F2F2D]';
}

export default function AdminTestingPage() {
  const [config, setConfig] = useState<AnalyticsTrackingConfig>(DEFAULT_ANALYTICS_TRACKING_CONFIG);
  const [lastTests, setLastTests] = useState<{ ranAt: string | null; results: TestResult[] | null }>({
    ranAt: null,
    results: null,
  });
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/testing');
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Не вдалося завантажити тестування');
        return;
      }
      if (data.config) setConfig(data.config);
      if (data.lastTests) setLastTests(data.lastTests);
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveConfig = async () => {
    setNotice('');
    const response = await fetch('/api/admin/testing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save_config', config }),
    });
    setNotice(response.ok ? 'Налаштування збережено' : 'Не вдалося зберегти налаштування');
  };

  const runTests = async () => {
    setRunning(true);
    setError('');
    try {
      const response = await fetch('/api/admin/testing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_tests' }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setLastTests({ ranAt: data.ranAt, results: data.results });
      } else {
        setError(data.error || 'Тести не виконались');
      }
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">Система</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Тестування</h1>
        <p className="mt-1 text-sm text-[#787774]">
          Збір статистики по діях користувача та smoke-тести API
        </p>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg border border-[#EAEAEA] bg-white px-4 py-3 text-sm text-[#1A1A1A]">
          {notice}
        </div>
      ) : null}

      <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-[#1A1A1A]">Збір аналітики</h2>
          <label className="flex items-center gap-2 text-sm text-[#1A1A1A]">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            />
            Увімкнено
          </label>
        </div>

        <div className="divide-y divide-[#F0EFEC]">
          {TOGGLE_LABELS.map((item) => (
            <label key={item.key} className="flex items-center justify-between gap-4 py-3 text-sm text-[#1A1A1A]">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(config[item.key])}
                onChange={(e) => setConfig({ ...config, [item.key]: e.target.checked })}
              />
            </label>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void saveConfig()}
          className="mt-4 rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
        >
          Зберегти налаштування
        </button>
      </section>

      <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#1A1A1A]">Smoke-тести API</h2>
            <p className="mt-1 text-sm text-[#787774]">Health, home-activity, listings feed і база</p>
          </div>
          <button
            type="button"
            onClick={() => void runTests()}
            disabled={running}
            className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {running ? 'Запуск…' : 'Запустити тести'}
          </button>
        </div>

        {lastTests.ranAt ? (
          <p className="mb-3 text-xs text-[#787774]">
            Останній запуск: {new Date(lastTests.ranAt).toLocaleString('uk-UA')}
          </p>
        ) : null}

        <div className="space-y-2">
          {(lastTests.results ?? []).map((test) => (
            <div
              key={test.name}
              className="flex flex-col gap-2 rounded-md border border-[#F0EFEC] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#1A1A1A]">{test.name}</p>
                <p className="text-xs text-[#787774]">
                  {test.message} · {test.latencyMs} ms
                </p>
              </div>
              <span className={`w-fit rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(test.status)}`}>
                {test.status}
              </span>
            </div>
          ))}
          {(lastTests.results?.length ?? 0) === 0 ? (
            <p className="text-sm text-[#787774]">Тести ще не запускались</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
