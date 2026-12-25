'use client';

import { useEffect, useState } from 'react';

export default function SettingsPage() {
  const [paidListingsEnabled, setPaidListingsEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    void fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await fetch('/api/admin/settings');
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setPaidListingsEnabled(data.settings?.paidListingsEnabled || false);
      } else {
        setError(data.error || 'Не вдалося завантажити налаштування');
      }
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'paidListingsEnabled',
          value: paidListingsEnabled,
          description: 'Enable or disable paid listings system',
        }),
      });
      if (response.ok) {
        setNotice('Налаштування збережено');
      } else {
        setError('Помилка збереження');
      }
    } catch {
      setError('Помилка збереження');
    } finally {
      setSaving(false);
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
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Налаштування</h1>
        <p className="mt-1 text-sm text-[#787774]">Основні параметри платформи</p>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg border border-[#EDF3EC] bg-[#EDF3EC] px-4 py-3 text-sm text-[#346538]">
          {notice}
        </div>
      ) : null}

      <section className="rounded-lg border border-[#EAEAEA] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 border-b border-[#F0EFEC] pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[#1A1A1A]">Платні оголошення</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#787774]">
              Коли увімкнено, користувачі платять за оголошення, окрім першого безкоштовного. Платні
              оголошення потрапляють на модерацію перед публікацією.
            </p>
            <ul className="mt-3 space-y-1 text-sm text-[#2F3437]">
              <li>Перше оголошення безкоштовне</li>
              <li>Наступні — пакети на 1, 5 або 10 оголошень</li>
              <li>Платні оголошення йдуть на модерацію</li>
              <li>При відхиленні кошти повертаються</li>
            </ul>
          </div>
          <div className="flex items-center gap-3 sm:flex-col sm:items-end">
            <button
              type="button"
              onClick={() => setPaidListingsEnabled(!paidListingsEnabled)}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                paidListingsEnabled ? 'bg-[#1A1A1A]' : 'bg-[#EAEAEA]'
              }`}
              aria-pressed={paidListingsEnabled}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
                  paidListingsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <p className="text-sm font-medium text-[#1A1A1A]">
              {paidListingsEnabled ? 'Увімкнено' : 'Вимкнено'}
            </p>
          </div>
        </div>

        <div className="border-b border-[#F0EFEC] py-5">
          <h2 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Тарифи</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg bg-[#F7F6F3] p-4">
              <h3 className="mb-3 text-sm font-medium text-[#1A1A1A]">Пакети оголошень</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#787774]">1 оголошення</span>
                  <span className="font-medium tabular-nums text-[#1A1A1A]">2€</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#787774]">5 оголошень</span>
                  <span className="font-medium tabular-nums text-[#1A1A1A]">8€</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#787774]">10 оголошень</span>
                  <span className="font-medium tabular-nums text-[#1A1A1A]">14€</span>
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-[#F7F6F3] p-4">
              <h3 className="mb-3 text-sm font-medium text-[#1A1A1A]">Реклама на 7 днів</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#787774]">Виділення кольором</span>
                  <span className="font-medium tabular-nums text-[#1A1A1A]">1,5€</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#787774]">ТОП категорії</span>
                  <span className="font-medium tabular-nums text-[#1A1A1A]">2€</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#787774]">VIP</span>
                  <span className="font-medium tabular-nums text-[#1A1A1A]">4,5€</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-stretch pt-5 sm:justify-end">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="w-full rounded-md bg-[#1A1A1A] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 sm:w-auto"
          >
            {saving ? 'Збереження…' : 'Зберегти налаштування'}
          </button>
        </div>
      </section>
    </div>
  );
}
