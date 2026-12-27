'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface FinanceStats {
  period: string;
  packages: {
    totalPurchases: number;
    balanceRevenue: number;
    directRevenue: number;
    totalRevenue: number;
  };
  promotions: {
    totalPurchases: number;
    balanceRevenue: number;
    directRevenue: number;
    totalRevenue: number;
    byType: Array<{
      type: string;
      count: number;
      revenue: number;
    }>;
  };
  balanceTopUps: {
    totalTopUps: number;
    totalAmount: number;
  };
  totalRevenue: number;
  dailyStats: Array<{
    date: string;
    amount: number;
    type: string;
  }>;
}

const PERIODS = ['day', 'week', 'month', 'year', 'all'] as const;

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('uk-UA', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(amount);
}

function promotionName(type: string) {
  const names: Record<string, string> = {
    highlighted: 'Виділення',
    top_category: 'ТОП категорії',
    vip: 'VIP',
  };
  return names[type] || type;
}

function periodName(period: string) {
  const names: Record<string, string> = {
    day: 'День',
    week: 'Тиждень',
    month: 'Місяць',
    year: 'Рік',
    all: 'Весь час',
  };
  return names[period] || period;
}

function share(part: number, total: number) {
  if (total <= 0) return '0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}

export default function FinancesPage() {
  const router = useRouter();
  const [stats, setStats] = useState<FinanceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('week');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        setError('');
        const response = await fetch(`/api/admin/finances?period=${period}`);
        if (response.status === 401) {
          router.push('/admin/login');
          return;
        }
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data?.packages || !data?.promotions || !data?.balanceTopUps) {
          if (!cancelled) {
            setStats(null);
            setError(data.error || 'Не вдалося завантажити фінанси');
          }
          return;
        }
        if (!cancelled) setStats(data);
      } catch {
        if (!cancelled) {
          setStats(null);
          setError('Помилка підключення до сервера');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [period, router]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
        {error || 'Помилка завантаження статистики'}
      </div>
    );
  }

  const rows = [
    {
      label: 'Пакети оголошень, пряма оплата',
      amount: stats.packages.directRevenue,
    },
    {
      label: 'Реклама, пряма оплата',
      amount: stats.promotions.directRevenue,
    },
    {
      label: 'Поповнення балансу',
      amount: stats.balanceTopUps.totalAmount,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">Система</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Фінанси</h1>
          <p className="mt-1 text-sm text-[#787774]">Доходи за період: {periodName(period)}</p>
        </div>
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-[#EAEAEA] bg-white p-1">
          {PERIODS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPeriod(item)}
              className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                period === item ? 'bg-[#1A1A1A] text-white' : 'text-[#2F3437] hover:bg-[#F0EFEC]'
              }`}
            >
              {periodName(item)}
            </button>
          ))}
        </div>
      </header>

      <section className="rounded-lg border border-[#EAEAEA] bg-white p-4 sm:p-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#787774]">
          Загальний дохід
        </p>
        <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#1A1A1A] sm:text-4xl">
          {formatCurrency(stats.totalRevenue)}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <article className="rounded-lg border border-[#EAEAEA] bg-white p-4">
          <p className="text-sm font-semibold text-[#1A1A1A]">Пакети оголошень</p>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-[#1A1A1A]">
            {stats.packages.totalPurchases}
          </p>
          <p className="mt-1 text-xs text-[#787774]">Продано</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#787774]">Пряма оплата</dt>
              <dd className="font-medium tabular-nums text-[#1A1A1A]">
                {formatCurrency(stats.packages.directRevenue)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#787774]">З балансу</dt>
              <dd className="tabular-nums text-[#1A1A1A]">
                {formatCurrency(stats.packages.balanceRevenue)}
              </dd>
            </div>
          </dl>
        </article>

        <article className="rounded-lg border border-[#EAEAEA] bg-white p-4">
          <p className="text-sm font-semibold text-[#1A1A1A]">Реклама</p>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-[#1A1A1A]">
            {stats.promotions.totalPurchases}
          </p>
          <p className="mt-1 text-xs text-[#787774]">Куплено</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#787774]">Пряма оплата</dt>
              <dd className="font-medium tabular-nums text-[#1A1A1A]">
                {formatCurrency(stats.promotions.directRevenue)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#787774]">З балансу</dt>
              <dd className="tabular-nums text-[#1A1A1A]">
                {formatCurrency(stats.promotions.balanceRevenue)}
              </dd>
            </div>
          </dl>
        </article>

        <article className="rounded-lg border border-[#EAEAEA] bg-white p-4">
          <p className="text-sm font-semibold text-[#1A1A1A]">Поповнення</p>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-[#1A1A1A]">
            {stats.balanceTopUps.totalTopUps}
          </p>
          <p className="mt-1 text-xs text-[#787774]">Транзакцій</p>
          <p className="mt-4 text-sm font-medium tabular-nums text-[#1A1A1A]">
            {formatCurrency(stats.balanceTopUps.totalAmount)}
          </p>
        </article>
      </div>

      {stats.promotions.byType.length > 0 ? (
        <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#1A1A1A]">Типи реклами</h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {stats.promotions.byType.map((promo) => (
              <div key={promo.type} className="rounded-lg bg-[#F7F6F3] px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#1A1A1A]">{promotionName(promo.type)}</p>
                  <p className="text-xs tabular-nums text-[#787774]">{promo.count} шт</p>
                </div>
                <p className="mt-2 text-lg font-semibold tabular-nums text-[#1A1A1A]">
                  {formatCurrency(promo.revenue)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {stats.dailyStats.length > 0 ? (
        <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#1A1A1A]">Щоденні надходження</h2>
          <div className="mt-3 divide-y divide-[#F0EFEC]">
            {stats.dailyStats.slice(0, 31).map((row) => (
              <div key={`${row.date}-${row.type}`} className="flex items-center justify-between gap-3 py-2.5">
                <p className="text-sm text-[#1A1A1A]">
                  {row.date}
                  <span className="ml-2 text-xs text-[#787774]">{row.type}</span>
                </p>
                <p className="text-sm font-semibold tabular-nums text-[#1A1A1A]">{formatCurrency(row.amount)}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
        <h2 className="text-sm font-semibold text-[#1A1A1A]">Структура доходу</h2>
        <div className="mt-3 divide-y divide-[#F0EFEC]">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 py-3">
              <p className="min-w-0 text-sm text-[#1A1A1A]">{row.label}</p>
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold tabular-nums text-[#1A1A1A]">
                  {formatCurrency(row.amount)}
                </p>
                <p className="text-xs tabular-nums text-[#787774]">{share(row.amount, stats.totalRevenue)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
