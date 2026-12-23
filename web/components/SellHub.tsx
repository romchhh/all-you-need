'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Camera, FileText, MapPin, Megaphone, Plus, Trash2 } from 'lucide-react';
import {
  deleteListingDraft,
  listListingDrafts,
  listingDraftHasContent,
  type ListingDraft,
} from '@/lib/listing-drafts';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';

export function SellHub({
  t,
  lang,
  ownerKey,
  profileType,
}: {
  t: WebLocale;
  lang: string;
  ownerKey: string;
  profileType?: 'personal' | 'business';
}) {
  const [drafts, setDrafts] = useState<ListingDraft[]>([]);
  const [quota, setQuota] = useState<{ packages: number; freeAvailable: boolean } | null>(null);
  const uk = lang === 'uk';

  async function reload() {
    const rows = await listListingDrafts(ownerKey);
    const kept: ListingDraft[] = [];
    for (const row of rows) {
      if (listingDraftHasContent(row)) {
        kept.push(row);
      } else {
        await deleteListingDraft(ownerKey, row.id);
      }
    }
    setDrafts(kept);
  }

  useEffect(() => {
    void reload();
    void fetch('/api/listings/packages')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setQuota({
          packages: Number(data.currentBalance || 0),
          freeAvailable: !data.hasUsedFreeAd,
        });
      })
      .catch(() => undefined);
  }, [ownerKey]);

  const steps = uk
    ? [
        { icon: Camera, title: 'Фото', text: 'До 10 зображень, перше — обкладинка' },
        { icon: FileText, title: 'Опис', text: 'Назва, ціна та деталі' },
        { icon: MapPin, title: 'Місто', text: 'Опублікуйте — піде на модерацію' },
      ]
    : [
        { icon: Camera, title: 'Фото', text: 'До 10 изображений, первое — обложка' },
        { icon: FileText, title: 'Описание', text: 'Название, цена и детали' },
        { icon: MapPin, title: 'Город', text: 'Опубликуйте — уйдёт на модерацию' },
      ];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="overflow-hidden rounded-[28px] bg-[var(--tg-header)] px-5 py-7 text-white sm:px-8 sm:py-9">
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--tg-lime)]">
          TradeGround
        </p>
        <h1 className="mt-2.5 max-w-lg text-[28px] font-bold leading-[1.12] tracking-tight text-balance sm:text-[36px]">
          {uk ? 'Розмістіть оголошення за кілька хвилин' : 'Разместите объявление за несколько минут'}
        </h1>
        <p className="mt-3.5 max-w-md text-[14px] leading-relaxed text-white/72 sm:text-[15px]">
          {t.draftHint}
        </p>
      </div>

      {quota ? (
        <div className="mt-5 rounded-[22px] border border-[var(--tg-border)] bg-[var(--tg-lime-soft)] px-4 py-3 text-[13px] text-[var(--tg-olive)]">
          {quota.freeAvailable
            ? uk
              ? 'Доступне 1 безкоштовне оголошення.'
              : 'Доступно 1 бесплатное объявление.'
            : uk
              ? `Залишок пакетів: ${quota.packages}.`
              : `Остаток пакетов: ${quota.packages}.`}
        </div>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Link
          href={
            profileType
              ? `${withLang('/sell/new', lang)}?profileType=${profileType}`
              : withLang('/sell/new', lang)
          }
          className="group rounded-[24px] border border-[var(--tg-border)] bg-white p-5 shadow-[0_1px_0_rgba(30,32,29,0.03)] transition-all hover:border-[var(--tg-olive)]/35 hover:shadow-[0_10px_28px_rgba(30,32,29,0.06)]"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tg-lime-soft)] text-[var(--tg-olive)] transition group-hover:bg-[var(--tg-lime)]">
            <Plus size={18} />
          </span>
          <h2 className="mt-3.5 text-[17px] font-bold tracking-tight text-[var(--tg-ink)]">
            {uk ? 'Товари в каталог' : 'Товары в каталог'}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--tg-muted)]">
            {uk
              ? 'Маркетплейс: пакети оголошень, TOP/VIP реклама, автопродовження.'
              : 'Маркетплейс: пакеты объявлений, TOP/VIP реклама, автопродление.'}
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--tg-olive)]">
            {uk ? 'Створити' : 'Создать'}{' '}
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <Link
          href={withLang('/sell/channel', lang)}
          className="group rounded-[24px] border border-[var(--tg-border)] bg-white p-5 shadow-[0_1px_0_rgba(30,32,29,0.03)] transition-all hover:border-[var(--tg-olive)]/35 hover:shadow-[0_10px_28px_rgba(30,32,29,0.06)]"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tg-lime-soft)] text-[var(--tg-olive)] transition group-hover:bg-[var(--tg-lime)]">
            <Megaphone size={18} />
          </span>
          <h2 className="mt-3.5 text-[17px] font-bold tracking-tight text-[var(--tg-ink)]">
            {uk ? 'Послуги в канал' : 'Услуги в канал'}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--tg-muted)]">
            {uk
              ? 'Публікація в Telegram-канал з тарифами як у боті (виділення, закріп, сторіс).'
              : 'Публикация в Telegram-канал с тарифами как в боте (выделение, закреп, сторис).'}
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--tg-olive)]">
            {uk ? 'Опублікувати' : 'Опубликовать'}{' '}
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {steps.map((step) => (
          <div
            key={step.title}
            className="rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)]/80 px-4 py-4"
          >
            <step.icon size={18} className="text-[var(--tg-olive)]" aria-hidden />
            <p className="mt-2.5 text-[14px] font-semibold tracking-tight text-[var(--tg-ink)]">
              {step.title}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--tg-muted)]">{step.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-bold text-[var(--tg-ink)]">
            {uk ? 'Чернетки' : 'Черновики'}
          </h2>
          <Link
            href={withLang('/profile', lang)}
            className="text-[13px] font-medium text-[var(--tg-olive)]"
          >
            {uk ? 'Мої оголошення' : 'Мои объявления'}
          </Link>
        </div>
        {drafts.length === 0 ? (
          <p className="mt-3 text-[13px] text-[var(--tg-muted)]">
            {uk ? 'Поки немає збережених чернеток.' : 'Пока нет сохранённых черновиков.'}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {drafts.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--tg-border)] bg-white px-4 py-3"
              >
                <Link
                  href={withLang(`/sell/new?draft=${d.id}`, lang)}
                  className="min-w-0 flex-1"
                >
                  <p className="truncate text-[14px] font-semibold text-[var(--tg-ink)]">
                    {d.title || (uk ? 'Без назви' : 'Без названия')}
                  </p>
                  <p className="text-[12px] text-[var(--tg-muted)]">
                    {new Date(d.updatedAt).toLocaleString(uk ? 'uk-UA' : 'ru-RU')}
                  </p>
                </Link>
                <button
                  type="button"
                  aria-label={uk ? 'Видалити' : 'Удалить'}
                  onClick={() => {
                    void deleteListingDraft(ownerKey, d.id).then(reload);
                  }}
                  className="rounded-full p-2 text-[var(--tg-muted)] hover:bg-red-50 hover:text-red-600"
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
