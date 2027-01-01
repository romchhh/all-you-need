'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowDownLeft, Briefcase, Trash2, User } from 'lucide-react';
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
  hasBusiness = false,
  canUseBusiness = false,
}: {
  t: WebLocale;
  lang: string;
  ownerKey: string;
  profileType?: 'personal' | 'business';
  hasBusiness?: boolean;
  canUseBusiness?: boolean;
}) {
  const [drafts, setDrafts] = useState<ListingDraft[]>([]);
  const [quota, setQuota] = useState<{ packages: number; freeAvailable: boolean } | null>(null);
  const uk = lang === 'uk';
  const createHref = profileType
    ? `${withLang('/sell/new', lang)}?profileType=${profileType}`
    : withLang('/sell/new', lang);

  async function reload() {
    const rows = await listListingDrafts(ownerKey);
    const kept: ListingDraft[] = [];
    for (const row of rows) {
      if (listingDraftHasContent(row)) kept.push(row);
      else await deleteListingDraft(ownerKey, row.id);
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
        { n: '01', title: 'Фото', text: 'До 10 зображень, перше стає обкладинкою.' },
        { n: '02', title: 'Опис', text: 'Назва, ціна, розділ і деталі.' },
        { n: '03', title: 'Місто', text: 'Після публікації оголошення йде на модерацію.' },
      ]
    : [
        { n: '01', title: 'Фото', text: 'До 10 изображений, первое становится обложкой.' },
        { n: '02', title: 'Описание', text: 'Название, цена, раздел и детали.' },
        { n: '03', title: 'Город', text: 'После публикации объявление уходит на модерацию.' },
      ];

  return (
    <div>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="tg-page-title">
            {uk ? 'Нове оголошення' : 'Новое объявление'}
          </h1>
          <p className="tg-page-lead">{t.draftHint}</p>
        </div>
        {!canUseBusiness ? (
          <Link href={createHref} className="tg-btn-lime h-12 w-full justify-center px-5 text-[14px] lg:w-auto">
            <span className="text-[var(--tg-ink)]">{t.createListing}</span>
            <ArrowDownLeft size={14} className="text-[var(--tg-ink)]" aria-hidden />
          </Link>
        ) : null}
      </div>

      {hasBusiness && !canUseBusiness ? (
        <div className="mt-6 rounded-[22px] bg-[var(--tg-surface)] px-4 py-4">
          <p className="text-[15px] font-bold tracking-tight text-[var(--tg-ink)]">
            {uk ? 'Бізнес-вітрина зараз недоступна' : 'Бизнес-витрина сейчас недоступна'}
          </p>
          <p className="mt-1 text-[13px] leading-snug text-[var(--tg-muted)]">
            {uk
              ? 'Нові оголошення підуть від особистого профілю, доки профіль не буде схвалений і опублікований.'
              : 'Новые объявления пойдут от личного профиля, пока профиль не будет одобрен и опубликован.'}
          </p>
          <Link
            href={`${withLang('/profile', lang)}?mode=business`}
            className="mt-3 inline-flex text-[13px] font-semibold text-[var(--tg-olive)]"
          >
            {uk ? 'Керувати бізнес-профілем' : 'Управлять бизнес-профилем'}
          </Link>
        </div>
      ) : null}

      {canUseBusiness ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link
            href={`${withLang('/sell/new', lang)}?profileType=personal`}
            className={`rounded-[22px] border px-4 py-4 transition-colors ${
              profileType === 'personal' || !profileType
                ? 'border-[var(--tg-olive)]/25 bg-[var(--tg-lime-soft)]'
                : 'border-[var(--tg-border)] bg-white hover:bg-[var(--tg-surface)]'
            }`}
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[var(--tg-olive)]">
              <User size={18} />
            </span>
            <p className="mt-3 text-[16px] font-bold tracking-tight text-[var(--tg-ink)]">
              {uk ? 'Особисте оголошення' : 'Личное объявление'}
            </p>
            <p className="mt-1 text-[13px] leading-snug text-[var(--tg-muted)]">
              {uk ? 'Публікація від вашого імені продавця.' : 'Публикация от вашего имени продавца.'}
            </p>
          </Link>
          <Link
            href={`${withLang('/sell/new', lang)}?profileType=business`}
            className={`rounded-[22px] border px-4 py-4 transition-colors ${
              profileType === 'business'
                ? 'border-[var(--tg-olive)]/25 bg-[var(--tg-lime)]'
                : 'border-[var(--tg-border)] bg-white hover:bg-[var(--tg-surface)]'
            }`}
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--tg-header)] text-[var(--tg-lime)]">
              <Briefcase size={18} />
            </span>
            <p className="mt-3 text-[16px] font-bold tracking-tight text-[var(--tg-ink)]">
              {uk ? 'Бізнес-оголошення' : 'Бизнес-объявление'}
            </p>
            <p className="mt-1 text-[13px] leading-snug text-[var(--tg-muted)]">
              {uk ? 'Публікація від бізнес-профілю і вітрини.' : 'Публикация от бизнес-профиля и витрины.'}
            </p>
          </Link>
        </div>
      ) : null}

      {quota ? (
        <p className="mt-5 text-[13px] text-[var(--tg-muted)]">
          {quota.freeAvailable
            ? uk
              ? 'Доступне 1 безкоштовне оголошення.'
              : 'Доступно 1 бесплатное объявление.'
            : uk
              ? `Залишок пакетів: ${quota.packages}.`
              : `Остаток пакетов: ${quota.packages}.`}
        </p>
      ) : null}

      <div className="mt-8 grid gap-6 border-t border-[var(--tg-border)] pt-6 sm:grid-cols-3">
        {steps.map((step) => (
          <div key={step.n}>
            <p className="text-[12px] font-semibold text-[var(--tg-olive)]">{step.n}</p>
            <p className="mt-2 text-[17px] font-bold tracking-tight text-[var(--tg-ink)]">{step.title}</p>
            <p className="mt-1 text-[13px] leading-snug text-[var(--tg-muted)]">{step.text}</p>
          </div>
        ))}
      </div>

      {!hasBusiness ? (
        <div className="mt-8 border-t border-[var(--tg-border)] pt-6">
          <p className="text-[15px] font-bold tracking-tight text-[var(--tg-ink)]">{t.businessCtaTitle}</p>
          <p className="mt-1.5 max-w-lg text-[13px] leading-snug text-[var(--tg-muted)]">
            {t.businessCtaSubtitle}
          </p>
          <Link
            href={withLang('/business/edit', lang)}
            className="tg-btn-lime mt-4 inline-flex h-11 px-4 text-[13px]"
          >
            <span className="text-[var(--tg-ink)]">{t.createBusiness}</span>
            <ArrowDownLeft size={13} className="text-[var(--tg-ink)]" aria-hidden />
          </Link>
        </div>
      ) : null}

      <div className="mt-10">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[26px] font-bold leading-none tracking-tight text-[var(--tg-ink)]">
            {uk ? 'Чернетки' : 'Черновики'}
          </h2>
          <Link href={withLang('/profile', lang)} className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[var(--tg-ink)]">
            {uk ? 'Мої оголошення' : 'Мои объявления'}
            <ArrowDownLeft size={13} aria-hidden />
          </Link>
        </div>
        {drafts.length === 0 ? (
          <p className="mt-3 text-[13px] text-[var(--tg-muted)]">
            {uk ? 'Поки немає збережених чернеток.' : 'Пока нет сохранённых черновиков.'}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--tg-border)] border-y border-[var(--tg-border)]">
            {drafts.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-3.5">
                <Link
                  href={withLang(
                    `/sell/new?draft=${d.id}${profileType ? `&profileType=${profileType}` : ''}`,
                    lang,
                  )}
                  className="min-w-0 flex-1"
                >
                  <p className="truncate text-[15px] font-semibold text-[var(--tg-ink)]">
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
                  className="rounded-full p-2 text-[var(--tg-muted)] hover:text-red-600"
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
