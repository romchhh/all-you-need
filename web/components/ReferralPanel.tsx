'use client';

import { useEffect, useState } from 'react';

type Stats = {
  total_referrals: number;
  paid_referrals: number;
  total_reward: number;
};

export function ReferralPanel({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [linked, setLinked] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({ total_referrals: 0, paid_referrals: 0, total_reward: 0 });
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void fetch('/api/referral')
      .then(async (r) => {
        if (!r.ok) throw new Error('referral');
        return r.json();
      })
      .then((data) => {
        setLinked(Boolean(data.linked));
        setLink(data.link || null);
        if (data.stats) setStats(data.stats);
      })
      .catch(() => setError(uk ? 'Не вдалося завантажити реферальну програму' : 'Не удалось загрузить реферальную программу'))
      .finally(() => setLoading(false));
  }, [uk]);

  if (loading) {
    return <p className="text-[13px] text-[var(--tg-muted)]">{uk ? 'Завантажуємо…' : 'Загружаем…'}</p>;
  }
  if (error) {
    return <p className="text-[13px] text-red-600">{error}</p>;
  }

  async function linkTelegram() {
    const res = await fetch('/api/auth/link-telegram', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (data.deepLink) {
      setDeepLink(data.deepLink);
      window.open(data.deepLink, '_blank', 'noopener,noreferrer');
    }
  }

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  if (!linked) {
    return (
      <div className="rounded-[22px] border border-[var(--tg-border)] bg-white p-5">
        <p className="text-[15px] leading-relaxed text-[var(--tg-ink)]">
          {uk
            ? 'Реферальна програма працює через Telegram. Підключіть акаунт, щоб отримати своє посилання.'
            : 'Реферальная программа работает через Telegram. Подключите аккаунт, чтобы получить свою ссылку.'}
        </p>
        <button
          type="button"
          onClick={() => void linkTelegram()}
          className="mt-4 inline-flex rounded-full bg-[var(--tg-header)] px-5 py-2.5 text-[13px] font-semibold text-white"
        >
          {uk ? 'Підключити Telegram' : 'Подключить Telegram'}
        </button>
        {deepLink ? (
          <p className="mt-3 text-[12px] text-[var(--tg-muted)]">
            {uk ? 'Відкрийте бота і натисніть Start.' : 'Откройте бота и нажмите Start.'}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-[var(--tg-border)] bg-white p-3.5 text-center">
          <p className="text-[20px] font-bold text-[var(--tg-ink)]">{stats.total_referrals}</p>
          <p className="text-[11px] text-[var(--tg-muted)]">{uk ? 'Запрошені' : 'Приглашённые'}</p>
        </div>
        <div className="rounded-2xl border border-[var(--tg-border)] bg-white p-3.5 text-center">
          <p className="text-[20px] font-bold text-[var(--tg-ink)]">{stats.paid_referrals}</p>
          <p className="text-[11px] text-[var(--tg-muted)]">{uk ? 'З винагородою' : 'С наградой'}</p>
        </div>
        <div className="rounded-2xl border border-[var(--tg-border)] bg-white p-3.5 text-center">
          <p className="text-[20px] font-bold text-[var(--tg-ink)]">{stats.total_reward}€</p>
          <p className="text-[11px] text-[var(--tg-muted)]">{uk ? 'На баланс' : 'На баланс'}</p>
        </div>
      </div>
      <div className="rounded-[22px] border border-[var(--tg-border)] bg-white p-5">
        <p className="text-[13px] text-[var(--tg-muted)]">
          {uk
            ? '1€ на баланс, коли запрошений опублікує перше оголошення.'
            : '1€ на баланс, когда приглашённый опубликует первое объявление.'}
        </p>
        <p className="mt-3 break-all rounded-xl bg-[var(--tg-surface)] px-3 py-2 text-[13px] text-[var(--tg-ink)]">
          {link}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copy()}
            className="rounded-full bg-[var(--tg-lime)] px-4 py-2 text-[13px] font-semibold text-[var(--tg-ink)]"
          >
            {copied ? (uk ? 'Скопійовано' : 'Скопировано') : uk ? 'Копіювати' : 'Копировать'}
          </button>
          {link ? (
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(link)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-[var(--tg-border)] px-4 py-2 text-[13px] font-semibold text-[var(--tg-ink)]"
            >
              Telegram
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
