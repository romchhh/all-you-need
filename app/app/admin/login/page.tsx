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
    <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="admin-login-card w-full rounded-lg border border-[#EAEAEA] bg-white p-6 sm:p-7"
        style={{ maxWidth: 380 }}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#787774]">
          TradeGround
        </p>
        <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-[#1A1A1A]">Вхід</h1>
        <p className="mt-1 text-xs text-[#787774]">Адмін-панель</p>

        {error ? (
          <div className="mt-4 rounded-md border border-[#FDEBEC] bg-[#FDEBEC] px-3 py-2.5 text-xs text-[#9F2F2D]">
            {error}
          </div>
        ) : null}

        <label className="mt-5 block">
          <span className="mb-1 block text-[11px] font-medium text-[#787774]">Логін</span>
          <input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
            autoComplete="username"
            autoFocus
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-[11px] font-medium text-[#787774]">Пароль</span>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
            autoComplete="current-password"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full rounded-md bg-[#1A1A1A] px-3 py-2.5 text-sm font-medium text-white transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          {loading ? 'Вхід…' : 'Увійти'}
        </button>
      </form>
    </div>
  );
}
