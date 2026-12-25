'use client';

import { useEffect, useState } from 'react';

type Chat = { id: number; title: string; inviteLink: string | null };

export function ListingOwnerShare({
  listingId,
  lang,
  initialOpen = false,
}: {
  listingId: number;
  lang: string;
  initialOpen?: boolean;
}) {
  const uk = lang === 'uk';
  const [open, setOpen] = useState(initialOpen);
  const [catalog, setCatalog] = useState<Chat[]>([]);
  const [mine, setMine] = useState<Chat[]>([]);
  const [selectedCatalog, setSelectedCatalog] = useState<number[]>([]);
  const [selectedMine, setSelectedMine] = useState<number[]>([]);
  const [customTitle, setCustomTitle] = useState('');
  const [customLink, setCustomLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    void fetch('/api/share-chats')
      .then((r) => r.json())
      .then((data) => {
        setCatalog(Array.isArray(data.catalog) ? data.catalog : []);
        setMine(Array.isArray(data.mine) ? data.mine : []);
      })
      .catch(() => undefined);
  }, [open]);

  function toggle(list: number[], id: number, setList: (next: number[]) => void) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function addChat() {
    if (!customTitle.trim() || !customLink.trim()) return;
    const res = await fetch('/api/share-chats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: customTitle.trim(), inviteLink: customLink.trim() }),
    });
    if (res.ok) {
      setCustomTitle('');
      setCustomLink('');
      const data = await fetch('/api/share-chats').then((r) => r.json());
      setMine(Array.isArray(data.mine) ? data.mine : []);
    }
  }

  async function distribute() {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/listings/${listingId}/distribute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ catalogChatIds: selectedCatalog, customChatIds: selectedMine }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error || (uk ? 'Не вдалося надіслати' : 'Не удалось отправить'));
        return;
      }
      setMessage(
        uk
          ? 'Оголошення надіслано вам у Telegram. Перешліть його в обрані чати.'
          : 'Объявление отправлено вам в Telegram. Перешлите его в выбранные чаты.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex rounded-full border border-[var(--tg-border)] px-4 py-2 text-[13px] font-semibold text-[var(--tg-ink)]"
      >
        {uk ? 'Поширити в чати' : 'Поделиться в чаты'}
      </button>
      {open ? (
        <div className="mt-3 rounded-2xl border border-[var(--tg-border)] bg-white p-4">
          <p className="text-[13px] text-[var(--tg-muted)]">
            {uk
              ? 'Надішлемо оголошення вам у бот. Потім перешліть його в групи.'
              : 'Отправим объявление вам в бот. Затем перешлите его в группы.'}
          </p>
          <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
            {catalog.map((chat) => (
              <label key={`c-${chat.id}`} className="flex items-center gap-2 text-[13px] text-[var(--tg-ink)]">
                <input
                  type="checkbox"
                  checked={selectedCatalog.includes(chat.id)}
                  onChange={() => toggle(selectedCatalog, chat.id, setSelectedCatalog)}
                />
                {chat.title}
              </label>
            ))}
            {mine.map((chat) => (
              <label key={`m-${chat.id}`} className="flex items-center gap-2 text-[13px] text-[var(--tg-ink)]">
                <input
                  type="checkbox"
                  checked={selectedMine.includes(chat.id)}
                  onChange={() => toggle(selectedMine, chat.id, setSelectedMine)}
                />
                {chat.title}
              </label>
            ))}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={uk ? 'Назва чату' : 'Название чата'}
              className="rounded-xl border border-[var(--tg-border)] px-3 py-2 text-[13px]"
            />
            <input
              value={customLink}
              onChange={(e) => setCustomLink(e.target.value)}
              placeholder="https://t.me/..."
              className="rounded-xl border border-[var(--tg-border)] px-3 py-2 text-[13px]"
            />
            <button
              type="button"
              onClick={() => void addChat()}
              className="rounded-xl border border-[var(--tg-border)] px-3 py-2 text-[13px] font-semibold"
            >
              {uk ? 'Додати' : 'Добавить'}
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void distribute()}
            className="mt-3 inline-flex rounded-full bg-[var(--tg-header)] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? (uk ? 'Надсилаємо…' : 'Отправляем…') : uk ? 'Надіслати в Telegram' : 'Отправить в Telegram'}
          </button>
          {message ? <p className="mt-2 text-[13px] text-[var(--tg-olive)]">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
