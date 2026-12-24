'use client';

import { useEffect, useState } from 'react';
import { Eye, Heart, MessageCircle, Star, Store } from 'lucide-react';
import type {
  BusinessProfileStatsPayload,
  BusinessProListingRow,
  BusinessProPromotionRow,
} from '@/lib/business-stats';

type StatsResponse = BusinessProfileStatsPayload & {
  plan?: string | null;
  businessName?: string;
  subscriptionStatus?: string;
  pro?: {
    listings: BusinessProListingRow[];
    promotions: BusinessProPromotionRow[];
  } | null;
};

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Eye;
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--tg-border)] bg-white p-3.5">
      <div className="flex items-center gap-2 text-[var(--tg-olive)]">
        <Icon size={16} />
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--tg-muted)]">
          {label}
        </span>
      </div>
      <p className="mt-2 text-[22px] font-bold tracking-tight text-[var(--tg-ink)]">{value}</p>
    </div>
  );
}

export function BusinessStatsPanel({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<7 | 30 | 90>(30);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch(`/api/business-profile/stats?period=${period}`);
        const data = await res.json();
        if (!cancelled && res.ok) setStats(data);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [period]);

  if (loading && !stats) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-[22px] border border-[var(--tg-border)] bg-white p-5 text-[13px] text-[var(--tg-muted)]">
        {uk ? 'Завантажуємо статистику…' : 'Загружаем статистику…'}
      </section>
    );
  }

  if (!stats) return null;

  const isPro = (stats.plan || '').toLowerCase() === 'business_pro';

  return (
    <section className="mx-auto mt-8 max-w-2xl space-y-4 rounded-[22px] border border-[var(--tg-border)] bg-[#fafbf8] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold text-[var(--tg-ink)]">
            {isPro
              ? uk
                ? 'Аналітика бізнесу'
                : 'Аналитика бизнеса'
              : uk
                ? 'Статистика бізнесу'
                : 'Статистика бизнеса'}
          </h2>
          <p className="text-[12px] text-[var(--tg-muted)]">
            {uk ? `Останні ${period} днів · вітрина` : `Последние ${period} дней · витрина`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {([7, 30, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setPeriod(days)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                period === days
                  ? 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
                  : 'border border-[var(--tg-border)] text-[var(--tg-muted)]'
              }`}
            >
              {days}
            </button>
          ))}
        </div>
        {isPro ? (
          <span className="rounded-full border border-[#3F5331]/25 bg-[var(--tg-lime)] px-2.5 py-1 text-[10px] font-bold tracking-wide text-[var(--tg-ink)]">
            PRO
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <StatCard
          icon={Eye}
          label={uk ? 'Перегляди' : 'Просмотры'}
          value={stats.listingViews + stats.profileViews}
        />
        <StatCard
          icon={MessageCircle}
          label={uk ? 'Звернення' : 'Обращения'}
          value={stats.contactClicks}
        />
        <StatCard
          icon={Heart}
          label={uk ? 'В обраному' : 'В избранном'}
          value={stats.favoritesTotal}
        />
        <StatCard
          icon={Star}
          label={uk ? 'Рейтинг' : 'Рейтинг'}
          value={
            stats.reviewsCount > 0
              ? `${stats.rating.toFixed(1)} (${stats.reviewsCount})`
              : '—'
          }
        />
        <StatCard
          icon={Store}
          label={uk ? 'Активні' : 'Активные'}
          value={stats.activeListings}
        />
        <StatCard
          icon={Store}
          label={uk ? 'Підписники' : 'Подписчики'}
          value={stats.followersCount}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-[12px]">
        <div className="rounded-xl bg-white px-2 py-2.5">
          <p className="font-bold text-[var(--tg-ink)]">{stats.totalListings}</p>
          <p className="text-[var(--tg-muted)]">{uk ? 'всього' : 'всего'}</p>
        </div>
        <div className="rounded-xl bg-white px-2 py-2.5">
          <p className="font-bold text-[var(--tg-ink)]">{stats.pendingListings}</p>
          <p className="text-[var(--tg-muted)]">{uk ? 'на модерації' : 'на модерации'}</p>
        </div>
        <div className="rounded-xl bg-white px-2 py-2.5">
          <p className="font-bold text-[var(--tg-ink)]">{stats.inactiveListings}</p>
          <p className="text-[var(--tg-muted)]">{uk ? 'неактивні' : 'неактивные'}</p>
        </div>
      </div>

      {isPro && stats.pro ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-[var(--tg-border)] bg-white p-3.5">
            <h3 className="text-[13px] font-semibold text-[var(--tg-ink)]">
              {uk ? 'Оголошення за переглядами' : 'Объявления по просмотрам'}
            </h3>
            {stats.pro.listings.length === 0 ? (
              <p className="mt-2 text-[12px] text-[var(--tg-muted)]">
                {uk ? 'Поки немає активних бізнес-оголошень' : 'Пока нет активных бизнес-объявлений'}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--tg-border)]">
                {stats.pro.listings.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-[12px]">
                    <span className="min-w-0 truncate font-medium text-[var(--tg-ink)]">{row.title}</span>
                    <span className="shrink-0 tabular-nums text-[var(--tg-muted)]">
                      {row.views} · {row.favoritesCount}
                      {row.promotionType ? ` · ${row.promotionType}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-2xl border border-[var(--tg-border)] bg-white p-3.5">
            <h3 className="text-[13px] font-semibold text-[var(--tg-ink)]">
              {uk ? 'Історія просування' : 'История продвижения'}
            </h3>
            {stats.pro.promotions.length === 0 ? (
              <p className="mt-2 text-[12px] text-[var(--tg-muted)]">
                {uk ? 'Просувань ще не було' : 'Продвижений ещё не было'}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--tg-border)]">
                {stats.pro.promotions.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-[12px]">
                    <span className="min-w-0 truncate font-medium text-[var(--tg-ink)]">
                      {row.listingTitle}
                    </span>
                    <span className="shrink-0 text-[var(--tg-muted)]">{row.promotionType}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
