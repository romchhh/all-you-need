'use client';

import { useEffect, useState } from 'react';
import { Eye, Heart, MessageCircle, Star, Store } from 'lucide-react';
import type { BusinessProfileStatsPayload } from '@/lib/business-stats';

type StatsResponse = BusinessProfileStatsPayload & {
  plan?: string | null;
  businessName?: string;
  subscriptionStatus?: string;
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

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/business-profile/stats');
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
  }, []);

  if (loading) {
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
            {uk ? 'Останні 30 днів · вітрина' : 'Последние 30 дней · витрина'}
          </p>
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
    </section>
  );
}
