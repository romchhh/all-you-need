'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import SimpleChart from '@/components/admin/SimpleChart';
import type { AnalyticsSummary } from '@/lib/analytics/analyticsStore';
import {
  categoryLabel,
  eventLabel,
  EVENT_GROUP_HINTS,
  EVENT_GROUP_LABELS,
  formatCount,
  pct,
} from '@/lib/analytics/analyticsDisplay';

const GUIDE_STEPS = [
  {
    title: '1. Збір подій',
    text: 'Кожна дія в Telegram Web App надсилається на сервер і зберігається в AnalyticsEvent.',
  },
  {
    title: '2. Групи подій',
    text: 'Навігація, оголошення, пошук, залучення та монетизація.',
  },
  {
    title: '3. Конверсія',
    text: 'Головна метрика: скільки переглядів оголошення перетворюються на контакт із продавцем.',
  },
  {
    title: '4. Налаштування',
    text: 'Які події відстежуються — у розділі «Тестування». Якщо метрика нульова, перевірте трекінг.',
  },
];

function periodLabel(days: number): string {
  if (days === 7) return 'за 7 днів';
  if (days === 90) return 'за 90 днів';
  return 'за 30 днів';
}

function countByEvent(data: AnalyticsSummary | null, name: string): number {
  return data?.byEvent.find((e) => e.eventName === name)?.count ?? 0;
}

function formatEntity(row: AnalyticsSummary['recentEvents'][0]): ReactNode {
  if (!row.entityType || !row.entityId) return '—';
  if (row.entityType === 'listing') {
    return (
      <Link href={`/admin/listings/${row.entityId}`} className="text-[#1A1A1A] underline-offset-2 hover:underline">
        Оголошення №{row.entityId}
      </Link>
    );
  }
  if (row.entityType === 'category') return categoryLabel(row.entityId);
  if (row.entityType === 'query') return `«${row.entityId}»`;
  return `${row.entityType}: ${row.entityId}`;
}

function RankedBars({
  title,
  hint,
  rows,
  maxItems = 12,
  renderLabel,
}: {
  title: string;
  hint?: string;
  rows: Array<{ key: string; label: string; count: number; href?: string }>;
  maxItems?: number;
  renderLabel?: (row: { key: string; label: string; count: number; href?: string }) => ReactNode;
}) {
  const slice = rows.slice(0, maxItems);
  const max = Math.max(...slice.map((r) => r.count), 1);

  return (
    <div className="h-full rounded-lg border border-[#EAEAEA] bg-white p-4">
      <h2 className="text-sm font-semibold text-[#1A1A1A]">{title}</h2>
      {hint ? <p className="mt-1 mb-4 text-xs text-[#787774]">{hint}</p> : <div className="mb-4" />}
      {slice.length === 0 ? (
        <p className="text-sm text-[#787774]">Поки немає даних за обраний період</p>
      ) : (
        <ul className="space-y-3">
          {slice.map((row, index) => {
            const width = Math.max(4, (row.count / max) * 100);
            const labelNode = renderLabel ? (
              renderLabel(row)
            ) : row.href ? (
              <Link href={row.href} className="block truncate text-[#1A1A1A] underline-offset-2 hover:underline">
                {row.label}
              </Link>
            ) : (
              <span className="block truncate text-[#1A1A1A]">{row.label}</span>
            );
            return (
              <li key={row.key}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="w-4 shrink-0 text-[10px] font-semibold text-[#787774]">{index + 1}</span>
                    {labelNode}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-[#1A1A1A]">
                    {formatCount(row.count)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#F0EFEC]">
                  <div className="h-full rounded-full bg-[#1A1A1A]" style={{ width: `${width}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  hint,
  showHint,
}: {
  label: string;
  value: string;
  sub?: string;
  hint: string;
  showHint: boolean;
}) {
  return (
    <div className="rounded-lg border border-[#EAEAEA] bg-white p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#787774]">{label}</p>
        {sub ? <span className="text-[10px] text-[#787774]">{sub}</span> : null}
      </div>
      <p className="text-2xl font-semibold tracking-tight tabular-nums text-[#1A1A1A]">{value}</p>
      {showHint ? <p className="mt-2 text-xs leading-relaxed text-[#787774]">{hint}</p> : null}
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  const load = useCallback(async (period = days) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/analytics?days=${period}`);
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        setData(payload);
      } else {
        setError(payload.error || 'Не вдалося завантажити аналітику');
      }
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  const listingViews = countByEvent(data, 'listing_view');
  const contacts = countByEvent(data, 'contact_seller');
  const searches = countByEvent(data, 'search_submit');
  const conversionRate =
    listingViews > 0 ? `${Math.round((contacts / listingViews) * 1000) / 10}%` : '—';
  const period = periodLabel(days);

  const funnelSteps = useMemo(
    () => [
      { label: 'Перегляди оголошень', count: listingViews },
      { label: '«Написати продавцю»', count: contacts },
      { label: 'Поділитися', count: countByEvent(data, 'share_listing') },
      { label: 'В обране', count: countByEvent(data, 'favorite_add') },
    ],
    [data, listingViews, contacts],
  );

  const maxFunnel = Math.max(...funnelSteps.map((s) => s.count), 1);

  if (loading && !data) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">Огляд</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Аналітика</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#787774]">
            Дії користувачів у Telegram Web App: перегляди, пошук, контакти та залучення.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#1A1A1A]"
          >
            <option value={7}>7 днів</option>
            <option value={30}>30 днів</option>
            <option value={90}>90 днів</option>
          </select>
          <button
            type="button"
            onClick={() => void load(days)}
            disabled={loading}
            className="rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#2F3437] disabled:opacity-50"
          >
            Оновити
          </button>
        </div>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}

      <div className="rounded-lg border border-[#EAEAEA] bg-white p-4 text-sm text-[#2F3437]">
        Період: <strong>{period}</strong>. Середньо{' '}
        <strong>{formatCount(data?.avgEventsPerDay ?? 0)}</strong> подій на день. Налаштування
        трекінгу —{' '}
        <Link href="/admin/testing" className="underline-offset-2 hover:underline">
          тестування
        </Link>
        .
      </div>

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#1A1A1A]">Ключові показники · {period}</h2>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="text-xs font-medium text-[#787774] hover:text-[#1A1A1A]"
        >
          {showGuide ? 'Сховати підказки' : 'Показати підказки'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard label="Усього подій" value={formatCount(data?.totalEvents ?? 0)} sub={period} hint="Кожна зафіксована дія: клік, перегляд, пошук, контакт." showHint={showGuide} />
        <KpiCard label="Унікальні користувачі" value={formatCount(data?.uniqueUsers ?? 0)} sub={period} hint="Акаунти з хоча б однією подією за період." showHint={showGuide} />
        <KpiCard label="Перегляди оголошень" value={formatCount(listingViews)} sub={period} hint="Відкриття картки оголошення." showHint={showGuide} />
        <KpiCard label="«Написати продавцю»" value={formatCount(contacts)} sub={period} hint="Натискання кнопки контакту." showHint={showGuide} />
        <KpiCard label="Конверсія в контакт" value={conversionRate} sub="views → contact" hint="Контакти поділені на перегляди." showHint={showGuide} />
        <KpiCard label="Пошукові запити" value={formatCount(searches)} sub={period} hint="Пошук із текстом у рядку." showHint={showGuide} />
      </div>

      {showGuide ? (
        <div className="rounded-lg border border-[#EAEAEA] bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Як читати ці цифри</h3>
          <ol className="grid gap-3 md:grid-cols-2">
            {GUIDE_STEPS.map((step) => (
              <li key={step.title} className="rounded-md bg-[#F7F6F3] px-3 py-2.5 text-sm">
                <p className="font-medium text-[#1A1A1A]">{step.title}</p>
                <p className="mt-0.5 text-[#787774]">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
        <h2 className="text-sm font-semibold text-[#1A1A1A]">Воронка залучення</h2>
        <p className="mt-1 mb-4 text-xs text-[#787774]">Ширина смуги — частка від найбільшого кроку.</p>
        <div className="space-y-4">
          {funnelSteps.map((step) => (
            <div key={step.label}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="text-[#2F3437]">{step.label}</span>
                <span className="font-semibold tabular-nums text-[#1A1A1A]">
                  {formatCount(step.count)}
                  {listingViews > 0 && step.label.includes('Написати') ? (
                    <span className="ml-1 font-normal text-[#787774]">
                      ({pct(step.count, listingViews)} від переглядів)
                    </span>
                  ) : null}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#F0EFEC]">
                <div
                  className="h-full rounded-full bg-[#1A1A1A]"
                  style={{ width: `${Math.max(2, (step.count / maxFunnel) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div>
          <SimpleChart
            title={`Активність за днями · ${period}`}
            data={(data?.dailyEvents ?? []).map((row) => ({ date: row.date, count: row.count }))}
            color="#1A1A1A"
            height={220}
          />
        </div>
        <RankedBars
          title="Групи подій"
          hint="Де користувачі проводять час."
          rows={(data?.byEventGroup ?? []).map((row) => ({
            key: row.eventGroup,
            label: EVENT_GROUP_LABELS[row.eventGroup] || row.eventGroup,
            count: row.count,
          }))}
          renderLabel={(row) => (
            <span className="block truncate">
              <span className="font-medium text-[#1A1A1A]">{row.label}</span>
              {EVENT_GROUP_HINTS[row.key] ? (
                <span className="block text-[11px] font-normal text-[#787774]">{EVENT_GROUP_HINTS[row.key]}</span>
              ) : null}
            </span>
          )}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <RankedBars
          title="Типи подій"
          hint="Розклад усіх подій за період."
          rows={(data?.byEvent ?? []).map((row) => ({
            key: row.eventName,
            label: eventLabel(row.eventName),
            count: row.count,
          }))}
        />
        <RankedBars
          title="Топ категорій"
          hint="Кліки по категоріях і підкатегоріях."
          rows={(data?.topCategories ?? []).map((row) => ({
            key: row.category,
            label: categoryLabel(row.category),
            count: row.count,
          }))}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <RankedBars
          title="Топ пошукових запитів"
          hint="Текст перед натисканням «шукати»."
          rows={(data?.topSearches ?? []).map((row) => ({
            key: row.query,
            label: `«${row.query}»`,
            count: row.count,
          }))}
        />
        <RankedBars
          title="Топ оголошень за переглядами"
          hint="Найчастіше відкривані картки."
          rows={(data?.topViewedListings ?? []).map((row) => ({
            key: row.listingId,
            label: row.title ? `#${row.listingId} · ${row.title}` : `№${row.listingId}`,
            count: row.count,
            href: `/admin/listings/${row.listingId}`,
          }))}
        />
      </div>

      <RankedBars
        title="Топ оголошень за контактами"
        hint="Оголошення, з яких найчастіше писали продавцю."
        maxItems={15}
        rows={(data?.topContactListings ?? []).map((row) => ({
          key: row.listingId,
          label: row.title ? `#${row.listingId} · ${row.title}` : `№${row.listingId}`,
          count: row.count,
          href: `/admin/listings/${row.listingId}`,
        }))}
      />

      <section className="rounded-lg border border-[#EAEAEA] bg-white">
        <div className="border-b border-[#EAEAEA] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#1A1A1A]">Останні 50 подій</h2>
          <p className="mt-1 text-xs text-[#787774]">Стрічка без фільтра періоду — для перевірки трекінгу.</p>
        </div>
        <div className="admin-table-wrap hidden lg:block">
          <table>
            <thead>
              <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
                <th className="px-3 py-2.5 font-medium">Час</th>
                <th className="px-3 py-2.5 font-medium">Подія</th>
                <th className="px-3 py-2.5 font-medium">Контекст</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentEvents ?? []).map((row) => (
                <tr key={row.id} className="border-b border-[#F0EFEC] last:border-0">
                  <td className="whitespace-nowrap px-3 py-2.5 text-sm tabular-nums text-[#787774]">
                    {row.createdAt?.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="px-3 py-2.5 text-sm text-[#1A1A1A]">{eventLabel(row.eventName)}</td>
                  <td className="max-w-xs truncate px-3 py-2.5 text-sm text-[#787774]">{formatEntity(row)}</td>
                </tr>
              ))}
              {(data?.recentEvents?.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-6 text-center text-sm text-[#787774]">
                    Подій ще немає — перевірте трекінг у{' '}
                    <Link href="/admin/testing" className="underline-offset-2 hover:underline">
                      тестуванні
                    </Link>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="space-y-2 p-3 lg:hidden">
          {(data?.recentEvents ?? []).map((row) => (
            <div key={row.id} className="rounded-md border border-[#F0EFEC] px-3 py-2">
              <p className="text-sm font-medium text-[#1A1A1A]">{eventLabel(row.eventName)}</p>
              <p className="mt-1 text-xs text-[#787774]">{formatEntity(row)}</p>
              <p className="mt-1 text-[11px] tabular-nums text-[#787774]">
                {row.createdAt?.replace('T', ' ').slice(0, 19)}
              </p>
            </div>
          ))}
          {(data?.recentEvents?.length ?? 0) === 0 ? (
            <p className="px-1 py-4 text-center text-sm text-[#787774]">Подій ще немає</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
