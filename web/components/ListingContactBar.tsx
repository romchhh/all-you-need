'use client';

import Link from 'next/link';
import { Send } from 'lucide-react';
import { RevealPhone } from '@/components/RevealPhone';

export function ListingContactBar({
  listingId,
  phone,
  telegramHref,
  originalPostUrl,
  sellerHref,
  lang,
  isOwner,
  editHref,
  editLabel,
  canEdit = true,
  ownerHint,
}: {
  listingId: number;
  phone: string | null;
  telegramHref: string | null;
  originalPostUrl?: string | null;
  sellerHref: string;
  lang: string;
  isOwner: boolean;
  editHref: string;
  editLabel: string;
  canEdit?: boolean;
  ownerHint?: string;
}) {
  const uk = lang === 'uk';

  function track() {
    void fetch('/api/analytics/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entityType: 'listing', entityId: listingId }),
    }).catch(() => {});
  }

  if (isOwner) {
    if (!canEdit) {
      return (
        <span className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--tg-surface)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-muted)]">
          {ownerHint || (uk ? 'Редагування недоступне' : 'Редактирование недоступно')}
        </span>
      );
    }
    return (
      <Link
        href={editHref}
        className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--tg-header)] px-5 py-3.5 text-[14px] font-semibold text-white"
      >
        {editLabel}
      </Link>
    );
  }

  return (
    <>
      {phone ? (
        <div onClick={track}>
          <RevealPhone
            phone={phone}
            lang={lang}
            className="flex-1 justify-center py-3.5 text-[14px]"
          />
        </div>
      ) : null}
      {telegramHref ? (
        <a
          href={telegramHref}
          target="_blank"
          rel="noreferrer"
          onClick={track}
          className="tg-btn-lime flex-1 justify-center px-5 py-3.5 text-[14px]"
        >
          <Send size={15} />
          Telegram
        </a>
      ) : null}
      {!phone && !telegramHref && originalPostUrl ? (
        <a
          href={originalPostUrl}
          target="_blank"
          rel="noreferrer"
          onClick={track}
          className="tg-btn-lime flex-1 justify-center px-5 py-3.5 text-[14px]"
        >
          {uk ? 'Оригінальне оголошення' : 'Оригинальное объявление'}
        </a>
      ) : null}
      {!phone && !telegramHref && !originalPostUrl ? (
        <Link
          href={sellerHref}
          className="tg-btn-lime flex-1 justify-center px-5 py-3.5 text-[14px]"
        >
          {uk ? 'Відкрити профіль' : 'Открыть профиль'}
        </Link>
      ) : null}
    </>
  );
}
