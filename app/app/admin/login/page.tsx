'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch('/api/admin/auth/check')
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated) router.push('/admin');
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (response.ok) {
        router.push('/admin');
      } else {
        setError([data.error, data.hint].filter(Boolean).join('. ') || 'Невірні облікові дані');
      }
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1E201D] px-4 py-8">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-[28px] bg-[#EFF4E7] p-7 shadow-[0_28px_80px_rgba(0,0,0,0.35)] sm:p-8"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#313B2A]">
          TradeGround
        </p>
        <h1 className="mt-2 text-[28px] font-bold tracking-tight text-[#1E201D]">
          Єдина адмінка
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[#313B2A]/80">
          Сайт · Mini App · Бот · Парсер — один вхід для всієї екосистеми.
        </p>

        {error ? (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
            {error}
          </div>
        ) : null}

        <label className="mt-6 block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[#313B2A]">Логін</span>
          <input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full rounded-2xl border border-[#1E201D]/15 bg-white px-4 py-3 text-[14px] text-[#1E201D] outline-none focus:border-[#313B2A]"
            autoComplete="username"
          />
        </label>
        <label className="mt-4 block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[#313B2A]">Пароль</span>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-2xl border border-[#1E201D]/15 bg-white px-4 py-3 text-[14px] text-[#1E201D] outline-none focus:border-[#313B2A]"
            autoComplete="current-password"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#C8E06A] text-[14px] font-semibold text-[#1E201D] disabled:opacity-50"
        >
          {loading ? 'Вхід…' : 'Увійти'}
        </button>
      </form>
    </div>
  );
}
