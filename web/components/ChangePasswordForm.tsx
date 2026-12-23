'use client';

import { useState } from 'react';

export function ChangePasswordForm({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/user/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, nextPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
        return;
      }
      setCurrentPassword('');
      setNextPassword('');
      setInfo(uk ? 'Пароль оновлено' : 'Пароль обновлён');
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 rounded-[22px] border border-[var(--tg-border)] bg-white p-5">
      <h2 className="text-[16px] font-bold text-[var(--tg-ink)]">
        {uk ? 'Змінити пароль' : 'Сменить пароль'}
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <input
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder={uk ? 'Поточний пароль' : 'Текущий пароль'}
          className="tg-field"
          autoComplete="current-password"
        />
        <input
          type="password"
          value={nextPassword}
          onChange={(e) => setNextPassword(e.target.value)}
          placeholder={uk ? 'Новий пароль' : 'Новый пароль'}
          className="tg-field"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>
      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
      {info ? <p className="mt-3 text-[13px] text-[var(--tg-olive)]">{info}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="mt-4 rounded-full bg-[var(--tg-header)] px-4 py-2.5 text-[13px] font-semibold text-white disabled:opacity-60"
      >
        {busy ? (uk ? 'Зберігаємо…' : 'Сохраняем…') : uk ? 'Оновити пароль' : 'Обновить пароль'}
      </button>
    </form>
  );
}
