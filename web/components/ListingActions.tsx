'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, Share2 } from 'lucide-react';
import { ShareSheet } from '@/components/ShareSheet';
import { withLang } from '@/lib/locale-path';
import type { Lang } from '@/lib/i18n';
import { isGuestFavorited, toggleGuestFavorite } from '@/lib/guest-favorites';

type Props = {
  listingId: number;
  shareUrl: string;
  shareTitle: string;
  shareText: string;
  initialFavorited: boolean;
  lang: Lang;
  favoritesLabel: string;
  shareLabel: string;
  copyLabel: string;
  copiedLabel: string;
  telegramLabel: string;
};

export function ListingActions({
  listingId,
  shareUrl,
  shareTitle,
  shareText,
  initialFavorited,
  lang,
  favoritesLabel,
  shareLabel,
  copyLabel,
  copiedLabel,
  telegramLabel,
}: Props) {
  const router = useRouter();
  const [favorited, setFavorited] = useState(initialFavorited);
  const [busy, setBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (initialFavorited) {
      setFavorited(true);
      return;
    }
    setFavorited(isGuestFavorited(listingId));
  }, [initialFavorited, listingId]);

  async function onFavorite() {
    if (busy) return;
    setBusy(true);
    const prev = favorited;
    setFavorited(!prev);
    try {
      const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId }),
      });
      if (res.status === 401) {
        setFavorited(toggleGuestFavorite(listingId));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setFavorited(prev);
        return;
      }
      setFavorited(!!data.favorited);
      router.refresh();
    } catch {
      setFavorited(prev);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--tg-border)] bg-white text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
          aria-label={shareLabel}
        >
          <Share2 size={18} />
        </button>
        <button
          type="button"
          onClick={onFavorite}
          disabled={busy}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--tg-border)] bg-white text-[var(--tg-ink)] hover:bg-[var(--tg-surface)] disabled:opacity-60"
          aria-label={favoritesLabel}
          aria-pressed={favorited}
        >
          <Heart size={18} className={favorited ? 'fill-[var(--tg-olive)] text-[var(--tg-olive)]' : ''} />
        </button>
      </div>

      <ShareSheet
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        title={shareTitle}
        text={shareText}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
        shareLabel={shareLabel}
        telegramLabel={telegramLabel}
      />
    </>
  );
}
