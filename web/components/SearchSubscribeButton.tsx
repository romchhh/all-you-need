'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, BellRing } from 'lucide-react';
import { withLang } from '@/lib/locale-path';

export function SearchSubscribeButton({
  query,
  lang,
  signedIn,
  mode = 'listings',
}: {
  query: string;
  lang: string;
  signedIn: boolean;
  mode?: 'listings' | 'businesses';
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const q = query.trim();

  useEffect(() => {
    if (!signedIn || q.length < 2) return;
    let cancelled = false;
    fetch(`/api/search-subscriptions?query=${encodeURIComponent(q)}&mode=${encodeURIComponent(mode)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setSubscribed(!!data.subscribed);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [q, signedIn, mode]);

  if (q.length < 2) return null;

  async function toggle() {
    if (!signedIn) {
      router.push(
        `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
      return;
    }
    setBusy(true);
    try {
      if (subscribed) {
        await fetch(
          `/api/search-subscriptions?query=${encodeURIComponent(q)}&mode=${encodeURIComponent(mode)}`,
          { method: 'DELETE' },
        );
        setSubscribed(false);
      } else {
        const res = await fetch('/api/search-subscriptions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, mode }),
        });
        if (res.ok) setSubscribed(true);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void toggle()}
      className={`inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold ${
        subscribed
          ? 'bg-[var(--tg-lime-soft)] text-[var(--tg-olive)]'
          : 'border border-[var(--tg-border)] bg-white text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]'
      }`}
    >
      {subscribed ? <BellRing size={15} /> : <Bell size={15} />}
      {subscribed
        ? uk
          ? 'Підписка активна'
          : 'Подписка активна'
        : uk
          ? 'Стежити за пошуком'
          : 'Следить за поиском'}
      {!subscribed ? (
        <span className="hidden text-[11px] font-medium text-[var(--tg-muted)] sm:inline">
          Telegram
        </span>
      ) : null}
    </button>
  );
}
