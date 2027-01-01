'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type TabId =
  | 'pending_manual'
  | 'auto_published'
  | 'rejected'
  | 'skipped'
  | 'channel_pending';

interface QueueStats {
  pendingManual: number;
  autoPublished: number;
  rejected: number;
  channelPending: number;
  skipped: number;
  autoPublishedToday: number;
}

interface QueueItem {
  id: number;
  source_channel: string;
  source_city?: string;
  title?: string;
  description?: string;
  category?: string;
  subcategory?: string;
  price?: string;
  location?: string;
  skip_reason?: string;
  review_note?: string;
  raw_text_preview?: string;
  msg_link?: string;
  marketplace_listing_id?: number | null;
  parser_type?: string;
  channel_mod_status?: string;
  created_at?: string;
  images?: string[];
}

const PERIOD_NOTE = 'за останні 7 днів';

const TABS: { id: TabId; label: string; hint: string }[] = [
  {
    id: 'pending_manual',
    label: 'Ручна перевірка',
    hint: 'Оголошення в Telegram-групі модерації',
  },
  {
    id: 'auto_published',
    label: 'Авто на МП',
    hint: 'Бот опублікував на маркетплейс без модератора',
  },
  {
    id: 'channel_pending',
    label: 'Канал очікує',
    hint: 'На МП уже є; для каналу потрібна кнопка в Telegram',
  },
  {
    id: 'skipped',
    label: 'AI / фільтр',
    hint: 'Пост відсіяно правилами якості або AI',
  },
  {
    id: 'rejected',
    label: 'Відхилено',
    hint: 'Модератор відхилив у Telegram-групі',
  },
];

const WORKFLOW_STEPS = [
  {
    title: '1. Парсинг каналу',
    text: 'Бот зчитує нові пости з Telegram-груп і проганяє їх через фільтр.',
  },
  {
    title: '2. Автопублікація на МП',
    text: 'Релевантні оголошення бот публікує на маркетплейс автоматично.',
  },
  {
    title: '3. Ручна модерація',
    text: 'Якщо автопублікація не спрацювала, картка потрапляє в групу модерації.',
  },
  {
    title: '4. Канали послуг',
    text: 'Публікація в Telegram-канали послуг лише вручну, навіть після автопублікації на МП.',
  },
];

function parsedImageUrl(path: string): string {
  const clean = path.replace(/^database\/parsed_photos\//, '').replace(/^parsed_photos\//, '');
  return `/api/parsed-images/${clean}`;
}

function formatCount(n: number): string {
  return n.toLocaleString('uk-UA');
}

export default function ParserQueuePage() {
  const [tab, setTab] = useState<TabId>('pending_manual');
  const [items, setItems] = useState<QueueItem[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [skipReasons, setSkipReasons] = useState<Array<{ reason: string; count: number }>>([]);
  const [channelFilter, setChannelFilter] = useState('');
  const [debouncedChannel, setDebouncedChannel] = useState('');
  const [offset, setOffset] = useState(0);
  const [showGuide, setShowGuide] = useState(false);
  const [error, setError] = useState('');
  const pageSize = 50;

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/parser/queue', { method: 'POST' });
      if (res.ok) setStats(await res.json());
    } catch {
      /* ignore */
    }
  }, []);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        tab,
        limit: String(pageSize),
        offset: String(offset),
        days: '7',
      });
      if (debouncedChannel.trim()) params.set('channel', debouncedChannel.trim());
      const res = await fetch(`/api/admin/parser/queue?${params}`);
      if (!res.ok) {
        setItems([]);
        setTotal(0);
        setError('Не вдалося завантажити чергу парсера');
        return;
      }
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
      setSkipReasons(data.skipReasons || []);
    } catch {
      setItems([]);
      setTotal(0);
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedChannel, offset]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedChannel(channelFilter);
      setOffset(0);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [channelFilter]);

  useEffect(() => {
    setOffset(0);
  }, [tab]);

  useEffect(() => {
    void fetchStats();
    void fetchItems();
  }, [fetchStats, fetchItems]);

  const statCards = stats
    ? [
        {
          key: 'autoPublishedToday',
          tab: 'auto_published' as TabId,
          label: 'Сьогодні авто МП',
          value: stats.autoPublishedToday,
          period: 'сьогодні',
          description: 'Скільки оголошень бот автоматично опублікував сьогодні.',
        },
        {
          key: 'pendingManual',
          tab: 'pending_manual' as TabId,
          label: 'Ручна перевірка',
          value: stats.pendingManual,
          period: PERIOD_NOTE,
          description: 'Записи в черзі, які ще чекають рішення модератора.',
        },
        {
          key: 'autoPublished',
          tab: 'auto_published' as TabId,
          label: 'Авто на МП',
          value: stats.autoPublished,
          period: PERIOD_NOTE,
          description: 'Автопублікації на маркетплейс без ручного підтвердження.',
        },
        {
          key: 'channelPending',
          tab: 'channel_pending' as TabId,
          label: 'Канал очікує',
          value: stats.channelPending,
          period: PERIOD_NOTE,
          description: 'Послуги вже на маркетплейсі, але ще не в Telegram-каналі.',
        },
        {
          key: 'skipped',
          tab: 'skipped' as TabId,
          label: 'AI / фільтр',
          value: stats.skipped,
          period: PERIOD_NOTE,
          description: 'Пости, які парсер навіть не додав у чергу.',
        },
        {
          key: 'rejected',
          tab: 'rejected' as TabId,
          label: 'Відхилено',
          value: stats.rejected,
          period: PERIOD_NOTE,
          description: 'Оголошення, які модератор відхилив у Telegram-групі.',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">Парсер</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Черга парсера</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#787774]">
            Потік з Telegram-каналів: автопублікація на маркетплейс і ручна модерація послуг.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void fetchStats();
            void fetchItems();
          }}
          className="self-start rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#2F3437]"
        >
          Оновити
        </button>
      </header>

      <div className="rounded-lg border border-[#EAEAEA] bg-white p-4 text-sm text-[#2F3437]">
        Маркетплейс публікується автоматично. Telegram-канали послуг підтверджуються лише вручну.
      </div>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}

      {stats ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1A1A1A]">Зведена статистика</h2>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="text-xs font-medium text-[#787774] hover:text-[#1A1A1A]"
            >
              {showGuide ? 'Сховати підказки' : 'Показати підказки'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {statCards.map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => setTab(card.tab)}
                className={`rounded-lg border bg-white p-4 text-left ${
                  tab === card.tab ? 'border-[#1A1A1A]' : 'border-[#EAEAEA] hover:bg-[#FAFAF9]'
                }`}
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#787774]">
                    {card.label}
                  </p>
                  <span className="text-[10px] text-[#787774]">{card.period}</span>
                </div>
                <p className="text-2xl font-semibold tabular-nums text-[#1A1A1A]">{formatCount(card.value)}</p>
                {showGuide ? (
                  <p className="mt-2 text-xs leading-relaxed text-[#787774]">{card.description}</p>
                ) : null}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {showGuide ? (
        <div className="rounded-lg border border-[#EAEAEA] bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-[#1A1A1A]">Покроковий процес</h3>
          <ol className="grid gap-3 md:grid-cols-2">
            {WORKFLOW_STEPS.map((step) => (
              <li key={step.title} className="rounded-md bg-[#F7F6F3] px-3 py-2.5 text-sm">
                <p className="font-medium text-[#1A1A1A]">{step.title}</p>
                <p className="mt-0.5 text-[#787774]">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-[#EAEAEA] bg-white p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            title={item.hint}
            className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium ${
              tab === item.id ? 'bg-[#1A1A1A] text-white' : 'text-[#2F3437] hover:bg-[#F0EFEC]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          placeholder="Фільтр каналу (@username)"
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="w-full flex-1 rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
        />
      </div>

      {tab === 'skipped' && skipReasons.length > 0 ? (
        <div className="rounded-lg border border-[#EAEAEA] bg-white p-4 text-sm">
          <p className="font-medium text-[#1A1A1A]">Топ причин skip за 7 днів</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {skipReasons.map((reason) => (
              <span
                key={reason.reason}
                className="rounded-md border border-[#EAEAEA] bg-[#F7F6F3] px-2.5 py-1 text-xs text-[#1A1A1A]"
              >
                {reason.reason}: {formatCount(reason.count)}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="flex min-h-[20vh] items-center justify-center text-sm text-[#787774]">
          Завантаження…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#EAEAEA] bg-white p-8 text-center text-sm text-[#787774]">
          У цій вкладці за останні 7 днів записів немає
        </div>
      ) : (
        <>
          <p className="text-sm text-[#787774]">
            Знайдено: <strong className="text-[#1A1A1A]">{formatCount(total)}</strong>
            {debouncedChannel.trim() ? ` · канал «${debouncedChannel.trim()}»` : ''}
          </p>
          <div className="space-y-3">
            {items.map((item) => (
              <article key={`${tab}-${item.id}`} className="rounded-lg border border-[#EAEAEA] bg-white p-4">
                <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-semibold text-[#1A1A1A]">
                      {item.title || item.skip_reason || `ID ${item.id}`}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#787774]">
                      @{item.source_channel}
                      {item.source_city ? ` · ${item.source_city}` : ''}
                      {item.category ? ` · ${item.category}` : ''}
                      {item.created_at ? ` · ${item.created_at}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.marketplace_listing_id ? (
                      <Link
                        href={`/admin/listings/${item.marketplace_listing_id}`}
                        className="rounded-md bg-[#F0EFEC] px-2.5 py-1 text-xs font-medium text-[#1A1A1A]"
                      >
                        МП #{item.marketplace_listing_id}
                      </Link>
                    ) : null}
                    {item.msg_link ? (
                      <a
                        href={item.msg_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-[#EAEAEA] px-2.5 py-1 text-xs font-medium text-[#1A1A1A]"
                      >
                        Оригінал
                      </a>
                    ) : null}
                  </div>
                </div>

                {item.review_note || item.skip_reason ? (
                  <p className="mb-2 rounded-md bg-[#FBF3DB] px-3 py-2 text-sm text-[#956400]">
                    {item.review_note || item.skip_reason}
                  </p>
                ) : null}

                {item.description ? (
                  <p className="mb-2 line-clamp-3 text-sm text-[#2F3437]">{item.description}</p>
                ) : null}
                {item.raw_text_preview && !item.description ? (
                  <p className="mb-2 line-clamp-3 text-sm text-[#787774]">{item.raw_text_preview}</p>
                ) : null}

                {item.images && item.images.length > 0 ? (
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {item.images.slice(0, 4).map((img) => (
                      <img
                        key={img}
                        src={parsedImageUrl(img)}
                        alt=""
                        className="h-16 w-16 shrink-0 rounded-md border border-[#EAEAEA] object-cover"
                      />
                    ))}
                  </div>
                ) : null}

                {tab === 'pending_manual' ? (
                  <p className="mt-2 text-xs text-[#956400]">Підтвердіть у Telegram-групі модерації</p>
                ) : null}
                {tab === 'channel_pending' ? (
                  <p className="mt-2 text-xs text-[#1F6C9F]">На МП уже є — для каналу підтвердіть у Telegram</p>
                ) : null}
              </article>
            ))}
          </div>
          {total > pageSize ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#EAEAEA] bg-white px-4 py-3">
              <p className="text-sm text-[#787774]">
                {offset + 1}–{Math.min(offset + pageSize, total)} з {total}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOffset((value) => Math.max(0, value - pageSize))}
                  disabled={offset === 0}
                  className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium disabled:opacity-40"
                >
                  Назад
                </button>
                <button
                  type="button"
                  onClick={() => setOffset((value) => value + pageSize)}
                  disabled={offset + pageSize >= total}
                  className="rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-medium disabled:opacity-40"
                >
                  Вперед
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
