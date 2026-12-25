'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { ShareSheet } from '@/components/ShareSheet';

export function BusinessShareButton({
  url,
  title,
  lang,
}: {
  url: string;
  title: string;
  lang: string;
}) {
  const uk = lang === 'uk';
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-[13px] font-semibold text-white"
      >
        <Share2 size={15} aria-hidden />
        {uk ? 'Поділитися' : 'Поделиться'}
      </button>
      <ShareSheet
        isOpen={open}
        onClose={() => setOpen(false)}
        url={url}
        title={title}
        text={title}
        copyLabel={uk ? 'Скопіювати посилання' : 'Скопировать ссылку'}
        copiedLabel={uk ? 'Скопійовано' : 'Скопировано'}
        shareLabel={uk ? 'Поділитися' : 'Поделиться'}
        telegramLabel="Telegram"
      />
    </>
  );
}
