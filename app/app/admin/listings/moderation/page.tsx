'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Summary = {
  marketplace: number;
  web: number;
  miniApp: number;
  channel: number;
  total: number;
};

export default function ModerationHubPage() {
  const [stats, setStats] = useState<Summary>({
    marketplace: 0,
    web: 0,
    miniApp: 0,
    channel: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/moderation/summary')
      .then((r) => r.json())
      .then((d) => {
        setStats({
          marketplace: d.marketplace || 0,
          web: d.web || 0,
          miniApp: d.miniApp || 0,
          channel: d.channel || 0,
          total: d.total || 0,
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-[#313B2A]">
        Завантаження…
      </div>
    );
  }

  const cards = [
    {
      href: '/admin/listings/moderation/marketplace?via=web',
      title: 'Сайт (web)',
      desc: 'Оголошення з веб-версії TradeGround',
      count: stats.web,
      accent: 'bg-[#C8E06A] text-[#1E201D]',
    },
    {
      href: '/admin/listings/moderation/marketplace?via=mini_app',
      title: 'Mini App',
      desc: 'Оголошення з Telegram Mini App',
      count: stats.miniApp,
      accent: 'bg-[#313B2A] text-[#EFF4E7]',
    },
    {
      href: '/admin/listings/moderation/telegram',
      title: 'Канал / бот',
      desc: 'TelegramListing: тарифи, публікація в канал',
      count: stats.channel,
      accent: 'bg-[#1E201D] text-[#EFF4E7]',
    },
    {
      href: '/admin/parser/queue',
      title: 'Парсер',
      desc: 'Черга автопарсингу та ручна перевірка',
      count: null,
      accent: 'bg-white text-[#1E201D] ring-1 ring-[#1E201D]/10',
    },
  ];

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#313B2A]/55">
            Unified moderation
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-[#1E201D]">
            Черга модерації
          </h1>
          <p className="mt-2 text-[14px] text-[#313B2A]/75">
            Сайт · Mini App · канал · парсер — одна черга. Зараз:{' '}
            <span className="font-semibold text-[#1E201D]">{stats.total}</span>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-[18px] border border-[#1E201D]/10 bg-white px-3 py-3 sm:min-w-[280px]">
          <div className="text-center">
            <p className="text-[18px] font-bold text-[#1E201D]">{stats.marketplace}</p>
            <p className="text-[10px] text-[#313B2A]/60">МП</p>
          </div>
          <div className="text-center">
            <p className="text-[18px] font-bold text-[#1E201D]">{stats.channel}</p>
            <p className="text-[10px] text-[#313B2A]/60">Канал</p>
          </div>
          <div className="text-center">
            <p className="text-[18px] font-bold text-[#1E201D]">{stats.total}</p>
            <p className="text-[10px] text-[#313B2A]/60">Разом</p>
          </div>
        </div>
      </div>

      {stats.total === 0 ? (
        <div className="mt-8 rounded-[24px] border border-dashed border-[#1E201D]/15 bg-white px-6 py-14 text-center">
          <p className="text-[18px] font-bold text-[#1E201D]">Все перевірено</p>
          <p className="mt-2 text-[13px] text-[#313B2A]/70">Нових оголошень на модерації немає</p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group rounded-[22px] border border-[#1E201D]/10 bg-white p-5 transition-shadow hover:shadow-[0_16px_40px_rgba(30,32,29,0.08)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold text-[#1E201D]">{card.title}</h2>
                <p className="mt-1 text-[13px] leading-snug text-[#313B2A]/70">{card.desc}</p>
              </div>
              {card.count != null ? (
                <span
                  className={`inline-flex min-w-[44px] items-center justify-center rounded-2xl px-3 py-2 text-[18px] font-bold ${card.accent}`}
                >
                  {card.count}
                </span>
              ) : (
                <span className={`rounded-2xl px-3 py-2 text-[12px] font-semibold ${card.accent}`}>
                  Відкрити
                </span>
              )}
            </div>
            <p className="mt-4 text-[13px] font-semibold text-[#313B2A] group-hover:text-[#1E201D]">
              Відкрити чергу →
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
