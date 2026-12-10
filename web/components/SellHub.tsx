'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Camera, FileText, MapPin, Plus, Trash2 } from 'lucide-react';
import { deleteListingDraft, listListingDrafts, type ListingDraft } from '@/lib/listing-drafts';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';

export function SellHub({
  t,
  lang,
  ownerKey,
}: {
  t: WebLocale;
  lang: string;
  ownerKey: string;
}) {
  const [drafts, setDrafts] = useState<ListingDraft[]>([]);
  const uk = lang === 'uk';

  async function reload() {
    const rows = await listListingDrafts(ownerKey);
    setDrafts(rows);
  }

  useEffect(() => {
    void reload();
  }, [ownerKey]);

  const steps = uk
    ? [
        { icon: Camera, title: 'Фото', text: 'До 10 зображень, перше — обкладинка' },
        { icon: FileText, title: 'Опис', text: 'Назва, ціна та деталі товару' },
        { icon: MapPin, title: 'Місто', text: 'Опублікуйте — піде на модерацію' },
      ]
    : [
        { icon: Camera, title: 'Фото', text: 'До 10 изображений, первое — обложка' },
        { icon: FileText, title: 'Описание', text: 'Название, цена и детали товара' },
        { icon: MapPin, title: 'Город', text: 'Опубликуйте — уйдёт на модерацию' },
      ];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="overflow-hidden rounded-[28px] bg-[var(--tg-header)] px-5 py-7 text-white sm:px-8 sm:py-9">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--tg-lime)]">
          TradeGround
        </p>
        <h1 className="mt-2 max-w-lg text-[28px] font-bold leading-tight tracking-tight sm:text-[36px]">
          {uk ? 'Розмістіть оголошення за кілька хвилин' : 'Разместите объявление за несколько минут'}
        </h1>
        <p className="mt-3 max-w-md text-[14px] leading-relaxed text-white/75 sm:text-[15px]">
          {t.draftHint}
        </p>
        <Link
          href={withLang('/sell/new', lang)}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--tg-lime)] px-6 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)] sm:text-[15px]"
        >
          <Plus size={18} className="text-[var(--tg-ink)]" />
          <span className="text-[var(--tg-ink)]">
            {uk ? 'Створити оголошення' : 'Создать объявление'}
          </span>
          <ArrowRight size={16} className="text-[var(--tg-ink)]" />
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {steps.map((step) => (
          <div
            key={step.title}
            className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] px-4 py-4"
          >
            <step.icon size={18} className="text-[var(--tg-olive)]" aria-hidden />
            <p className="mt-2 text-[14px] font-semibold text-[var(--tg-ink)]">{step.title}</p>
            <p className="mt-1 text-[12px] leading-snug text-[var(--tg-muted)]">{step.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-bold text-[var(--tg-ink)] sm:text-[20px]">
            {uk ? 'Чернетки' : 'Черновики'}
          </h2>
          {drafts.length > 0 ? (
            <span className="rounded-full bg-[var(--tg-surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--tg-olive)]">
              {drafts.length}
            </span>
          ) : null}
        </div>

        {drafts.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[var(--tg-border)] bg-[#fafbf8] px-5 py-8 text-center">
            <p className="text-[14px] font-medium text-[var(--tg-ink)]">
              {uk ? 'Чернеток поки немає' : 'Черновиков пока нет'}
            </p>
            <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
              {uk
                ? 'Прогрес зберігається автоматично під час заповнення'
                : 'Прогресс сохраняется автоматически при заполнении'}
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {drafts.map((draft) => (
              <li
                key={draft.id}
                className="flex items-center gap-3 rounded-2xl border border-[var(--tg-border)] bg-white p-3 shadow-[0_1px_0_rgba(0,0,0,0.03)] sm:p-4"
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--tg-surface)] sm:h-16 sm:w-16">
                  {draft.images[0]?.dataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={draft.images[0].dataUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <FileText size={20} className="text-[var(--tg-muted)]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-[var(--tg-ink)]">
                    {draft.title.trim() || (uk ? 'Без назви' : 'Без названия')}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[var(--tg-muted)]">
                    {new Date(draft.updatedAt).toLocaleString(uk ? 'uk-UA' : 'ru-RU')}
                    {draft.price && !draft.isFree ? ` · ${draft.price} ${draft.currency}` : ''}
                    {draft.isFree ? (uk ? ' · Безкоштовно' : ' · Бесплатно') : ''}
                  </p>
                </div>
                <Link
                  href={`${withLang('/sell/new', lang)}?draft=${draft.id}`}
                  className="shrink-0 rounded-full bg-[var(--tg-header)] px-3.5 py-2 text-[12px] font-semibold text-white sm:px-4"
                >
                  {uk ? 'Продовжити' : 'Продолжить'}
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteListingDraft(ownerKey, draft.id);
                    await reload();
                  }}
                  className="shrink-0 rounded-full p-2 text-[var(--tg-muted)] hover:bg-[#f3f4f2] hover:text-red-600"
                  aria-label="Delete draft"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
