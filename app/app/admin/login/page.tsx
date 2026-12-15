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
    <div className="flex min-h-screen items-center justify-center bg-[#1E201D] px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="admin-login-card w-full rounded-2xl bg-[#EFF4E7] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.35)] sm:p-7"
        style={{ maxWidth: 380 }}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#313B2A]/70">
          TradeGround
        </p>
        <h1 className="mt-1.5 text-[22px] font-bold tracking-tight text-[#1E201D]">
          Вхід в адмінку
        </h1>
        <p className="mt-1.5 text-[12px] leading-snug text-[#313B2A]/75">
          Сайт · Mini App · Бот · Парсер
        </p>

        {error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[12px] text-red-700">
            {error}
          </div>
        ) : null}

        <label className="mt-5 block">
          <span className="mb-1 block text-[11px] font-semibold text-[#313B2A]">Логін</span>
          <input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full rounded-xl border border-[#1E201D]/12 bg-white px-3.5 py-2.5 text-[14px] text-[#1E201D] outline-none focus:border-[#313B2A]"
            autoComplete="username"
            autoFocus
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-[11px] font-semibold text-[#313B2A]">Пароль</span>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-xl border border-[#1E201D]/12 bg-white px-3.5 py-2.5 text-[14px] text-[#1E201D] outline-none focus:border-[#313B2A]"
            autoComplete="current-password"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="mt-5 flex h-11 w-full items-center justify-center rounded-xl bg-[#C8E06A] text-[13px] font-semibold text-[#1E201D] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'Вхід…' : 'Увійти'}
        </button>
      </form>
    </div>
  );
}
