'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Users } from 'lucide-react';
import { withLang } from '@/lib/locale-path';

export function BusinessFollowButton({
  businessId,
  lang,
  signedIn,
  initialCount,
  isOwner,
}: {
  businessId: number;
  lang: string;
  signedIn: boolean;
  initialCount: number;
  isOwner: boolean;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [following, setFollowing] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/business/${businessId}/follow`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (typeof data.following === 'boolean') setFollowing(data.following);
        if (typeof data.followersCount === 'number') setCount(data.followersCount);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  if (isOwner) {
    return (
      <span className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-[13px] font-semibold text-white">
        <Users size={15} />
        {count} {uk ? 'підписників' : 'подписчиков'}
      </span>
    );
  }

  async function toggle() {
    if (!signedIn) {
      router.push(
        `${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
      return;
    }
    setBusy(true);
    const prev = following;
    setFollowing(!prev);
    setCount((n) => Math.max(0, n + (prev ? -1 : 1)));
    try {
      const res = await fetch(`/api/business/${businessId}/follow`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setFollowing(prev);
        setCount(initialCount);
        return;
      }
      setFollowing(!!data.following);
      if (typeof data.followersCount === 'number') setCount(data.followersCount);
    } catch {
      setFollowing(prev);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void toggle()}
      className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-[13px] font-semibold disabled:opacity-60 ${
        following
          ? 'border border-white/25 bg-white/10 text-white'
          : 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
      }`}
    >
      {following ? <Users size={15} /> : <UserPlus size={15} />}
      {following ? (uk ? 'Ви підписані' : 'Вы подписаны') : uk ? 'Підписатися' : 'Подписаться'}
      <span className="opacity-70">{count}</span>
    </button>
  );
}
