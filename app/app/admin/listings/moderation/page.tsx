'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Summary = {
  marketplace: number;
  web: number;
  miniApp: number;
  channel: number;
  businesses: number;
  total: number;
};

export default function ModerationHubPage() {
  const [stats, setStats] = useState<Summary>({
    marketplace: 0,
    web: 0,
    miniApp: 0,
    channel: 0,
    businesses: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/moderation/summary')
      .then(async (r) => {
        if (!r.ok) throw new Error('summary');
        return r.json();
      })
      .then((d) => {
        setStats({
          marketplace: d.marketplace || 0,
          web: d.web || 0,
          miniApp: d.miniApp || 0,
          channel: d.channel || 0,
          businesses: d.businesses || 0,
          total: d.total || 0,
        });
        setError('');
      })
      .catch(() => setError('Не вдалося завантажити чергу модерації'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  const cards = [
    {
      href: '/admin/listings/moderation/marketplace?via=web',
      title: 'Сайт',
      desc: 'Оголошення з веб-версії',
      count: stats.web,
    },
    {
      href: '/admin/listings/moderation/marketplace?via=mini_app',
      title: 'Mini App',
      desc: 'Оголошення з Telegram',
      count: stats.miniApp,
    },
    {
      href: '/admin/listings/moderation/telegram',
      title: 'Канал / бот',
      desc: 'TelegramListing і тарифи',
      count: stats.channel,
    },
    {
      href: '/admin/businesses/moderation',
      title: 'Бізнеси',
      desc: 'Бізнес-профілі з сайту і Mini App',
      count: stats.businesses,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">
            Модерація оголошень
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Черга</h1>
          <p className="mt-1 text-sm text-[#787774]">
            Зараз у черзі:{' '}
            <span className="font-semibold tabular-nums text-[#1A1A1A]">{stats.total}</span>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 rounded-lg border border-[#EAEAEA] bg-white px-4 py-3 sm:min-w-[240px]">
          <div className="text-center">
            <p className="text-lg font-semibold tabular-nums text-[#1A1A1A]">{stats.marketplace}</p>
            <p className="text-[10px] text-[#787774]">МП</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold tabular-nums text-[#1A1A1A]">{stats.channel}</p>
            <p className="text-[10px] text-[#787774]">Канал</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold tabular-nums text-[#1A1A1A]">{stats.total}</p>
            <p className="text-[10px] text-[#787774]">Усього</p>
          </div>
        </div>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="flex items-start justify-between gap-3 rounded-lg border border-[#EAEAEA] bg-white p-4 transition-colors hover:bg-[#FAFAF9]"
          >
            <div className="min-w-0">
              <p className="text-base font-semibold text-[#1A1A1A]">{card.title}</p>
              <p className="mt-1 text-sm text-[#787774]">{card.desc}</p>
            </div>
            {card.count != null ? (
              <span className="shrink-0 rounded-md bg-[#1A1A1A] px-2.5 py-1 text-sm font-semibold tabular-nums text-white">
                {card.count}
              </span>
            ) : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
