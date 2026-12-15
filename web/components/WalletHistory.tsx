'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

type History = {
  transactions: Array<{
    id: number;
    type: string;
    amount: number;
    description: string | null;
    createdAt: string;
    status: string;
  }>;
  packages: Array<{
    id: number;
    packageType: string;
    listingsCount: number;
    price: number;
    status: string;
    createdAt: string;
  }>;
  promotions: Array<{
    id: number;
    listingId: number | null;
    promotionType: string;
    price: number;
    status: string;
    createdAt: string;
  }>;
};

type Tab = 'transactions' | 'packages' | 'promotions';

function formatDate(value: string, uk: boolean) {
  try {
    return new Date(value).toLocaleDateString(uk ? 'uk-UA' : 'ru-RU', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return value;
  }
}

export function WalletHistory({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [data, setData] = useState<History | null>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('transactions');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || data) return;
    setLoading(true);
    void fetch('/api/user/wallet-history')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData({ transactions: [], packages: [], promotions: [] }))
      .finally(() => setLoading(false));
  }, [open, data]);

  const tabs: Array<{ key: Tab; label: string; count: number }> = [
    {
      key: 'transactions',
      label: uk ? 'Транзакції' : 'Транзакции',
      count: data?.transactions?.length || 0,
    },
    {
      key: 'packages',
      label: uk ? 'Пакети' : 'Пакеты',
      count: data?.packages?.length || 0,
    },
    {
      key: 'promotions',
      label: uk ? 'Реклама' : 'Реклама',
      count: data?.promotions?.length || 0,
    },
  ];

  return (
    <div className="mt-5 border-t border-white/10 pt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-2xl px-1 py-1 text-left transition-colors hover:opacity-90"
      >
        <span className="text-[14px] font-semibold text-white">
          {uk ? 'Історія операцій' : 'История операций'}
        </span>
        {open ? (
          <ChevronUp size={18} className="text-white/50" />
        ) : (
          <ChevronDown size={18} className="text-white/50" />
        )}
      </button>

      {open ? (
        <div className="mt-3">
          <div className="flex gap-1 rounded-2xl bg-white/5 p-1">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex-1 rounded-xl px-2 py-2 text-[12px] font-semibold transition-colors ${
                  tab === item.key
                    ? 'bg-[#C8E6A0] text-[#1a1a1a]'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {item.label}
                {data ? (
                  <span className="ml-1 opacity-70">({item.count})</span>
                ) : null}
              </button>
            ))}
          </div>

          <div className="mt-3 max-h-56 overflow-y-auto rounded-2xl border border-white/10 bg-black/20">
            {loading || !data ? (
              <p className="px-4 py-8 text-center text-[13px] text-white/50">
                {uk ? 'Завантаження…' : 'Загрузка…'}
              </p>
            ) : tab === 'transactions' ? (
              <HistoryList
                empty={uk ? 'Поки немає транзакцій' : 'Пока нет транзакций'}
                items={(data.transactions || []).map((t) => ({
                  id: t.id,
                  title: t.description || t.type,
                  meta: formatDate(t.createdAt, uk),
                  value: `€${Number(t.amount).toFixed(2)}`,
                  positive: Number(t.amount) >= 0,
                }))}
              />
            ) : tab === 'packages' ? (
              <HistoryList
                empty={uk ? 'Покупок пакетів ще не було' : 'Покупок пакетов ещё не было'}
                items={(data.packages || []).map((p) => ({
                  id: p.id,
                  title: `${p.listingsCount} ${uk ? 'оголошень' : 'объявлений'}`,
                  meta: `${formatDate(p.createdAt, uk)} · ${p.status}`,
                  value: `€${Number(p.price).toFixed(2)}`,
                  positive: false,
                }))}
              />
            ) : (
              <HistoryList
                empty={uk ? 'Рекламних оплат ще не було' : 'Рекламных оплат ещё не было'}
                items={(data.promotions || []).map((p) => ({
                  id: p.id,
                  title: p.promotionType + (p.listingId ? ` #${p.listingId}` : ''),
                  meta: `${formatDate(p.createdAt, uk)} · ${p.status}`,
                  value: `€${Number(p.price).toFixed(2)}`,
                  positive: false,
                }))}
              />
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function HistoryList({
  items,
  empty,
}: {
  items: Array<{
    id: number;
    title: string;
    meta: string;
    value: string;
    positive: boolean;
  }>;
  empty: string;
}) {
  if (!items.length) {
    return <p className="px-4 py-8 text-center text-[13px] text-white/45">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-white/10">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-white">{item.title}</p>
            <p className="mt-0.5 text-[11px] text-white/45">{item.meta}</p>
          </div>
          <span
            className={`shrink-0 text-[13px] font-bold ${
              item.positive ? 'text-[#C8E6A0]' : 'text-white'
            }`}
          >
            {item.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
