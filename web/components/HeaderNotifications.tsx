'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { withLang } from '@/lib/locale-path';

export function HeaderNotifications({
  lang,
  signedIn,
}: {
  lang: string;
  signedIn: boolean;
}) {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    void fetch('/api/notifications?count=1')
      .then((r) => r.json())
      .then((data) => setUnread(Number(data.unread) || 0))
      .catch(() => undefined);
  }, [signedIn]);

  if (!signedIn) return null;

  return (
    <Link
      href={withLang('/profile/notifications', lang)}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
      aria-label={lang === 'uk' ? 'Сповіщення' : 'Уведомления'}
    >
      <Bell size={18} />
      {unread > 0 ? (
        <span className="absolute right-1.5 top-1.5 min-w-[16px] rounded-full bg-[var(--tg-lime)] px-1 text-center text-[10px] font-bold leading-4 text-[var(--tg-ink)]">
          {unread > 9 ? '9+' : unread}
        </span>
      ) : null}
    </Link>
  );
}
