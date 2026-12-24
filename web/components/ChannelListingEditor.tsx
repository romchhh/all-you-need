'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ListingPhotoGrid, type PhotoItem } from '@/components/ListingPhotoGrid';
import { CitySearchField } from '@/components/CitySearchField';
import {
  fileToDataUrl,
  LISTING_DESCRIPTION_MAX,
  LISTING_MAX_PHOTOS,
  LISTING_TITLE_MAX,
  prepareListingPhotos,
} from '@/lib/image-client';
import {
  CHANNEL_TARIFF_PRICES,
  type ChannelTariff,
} from '@/lib/payments/paymentConstants';
import { withLang } from '@/lib/locale-path';

let photoId = 0;
function nextPhotoId(prefix: string) {
  photoId += 1;
  return `${prefix}-${photoId}`;
}

const TARIFF_META: Record<
  ChannelTariff,
  { uk: string; ru: string }
> = {
  standard: { uk: 'Стандарт (безкоштовно)', ru: 'Стандарт (бесплатно)' },
  highlighted: { uk: 'Виділення', ru: 'Выделение' },
  pinned_12h: { uk: 'Закріп 12 год', ru: 'Закреп 12 ч' },
  pinned_24h: { uk: 'Закріп 24 год', ru: 'Закреп 24 ч' },
  story: { uk: 'Сторіс', ru: 'Сторис' },
};

export function ChannelListingEditor({
  lang,
  defaultCity,
  hasContact = true,
}: {
  lang: string;
  defaultCity?: string;
  hasContact?: boolean;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState(defaultCity || 'Berlin');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [tariffs, setTariffs] = useState<ChannelTariff[]>(['standard']);
  const [paymentMethod, setPaymentMethod] = useState<'balance' | 'direct'>('direct');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const total = useMemo(() => {
    return tariffs.reduce((sum, t) => sum + CHANNEL_TARIFF_PRICES[t], 0);
  }, [tariffs]);

  function toggleTariff(key: ChannelTariff) {
    if (key === 'standard') return;
    setTariffs((prev) => {
      const has = prev.includes(key);
      if (has) return prev.filter((t) => t !== key);
      // pinned_12h and pinned_24h mutually exclusive
      let next = prev;
      if (key === 'pinned_12h') next = next.filter((t) => t !== 'pinned_24h');
      if (key === 'pinned_24h') next = next.filter((t) => t !== 'pinned_12h');
      return [...next, key];
    });
  }

  async function addPhotos(files: File[]) {
    if (!files.length) return;
    const slots = LISTING_MAX_PHOTOS - photos.length;
    const prepared = await prepareListingPhotos(files, slots);
    if (!prepared.length) return;
    setPhotos((prev) =>
      [
        ...prev,
        ...prepared.map((item) => ({
          id: nextPhotoId('ch'),
          preview: item.preview,
          file: item.file,
        })),
      ].slice(0, LISTING_MAX_PHOTOS),
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (title.trim().length < 3 || description.trim().length < 10) {
      setError(uk ? 'Заповніть назву та опис' : 'Заполните название и описание');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/channel-listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim().slice(0, LISTING_TITLE_MAX),
          description: description.trim().slice(0, LISTING_DESCRIPTION_MAX),
          price: Number(price) || 0,
          location,
          category: 'services_work',
          images: await Promise.all(
            photos.map(async (p) => {
              if (p.file) return fileToDataUrl(p.file);
              return p.existingUrl || p.preview;
            }),
          ),
          tariffs,
          paymentMethod: total > 0 ? paymentMethod : 'balance',
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
        return;
      }
      if (data.pageUrl) {
        window.location.href = data.pageUrl;
        return;
      }
      router.push(withLang('/profile?tab=channel', lang));
      router.refresh();
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl pb-28">
      <Link
        href={withLang('/sell', lang)}
        className="text-[13px] font-medium text-[var(--tg-muted)] transition-colors hover:text-[var(--tg-ink)]"
      >
        ← {uk ? 'Назад' : 'Назад'}
      </Link>
      <h1 className="mt-2 text-[28px] font-bold tracking-tight text-[var(--tg-ink)] text-balance sm:text-[34px]">
        {uk ? 'Публікація в канал' : 'Публикация в канал'}
      </h1>
      <p className="mt-1.5 max-w-lg text-[13px] leading-relaxed text-[var(--tg-muted)]">
        {uk
          ? 'Тарифи як у Telegram-боті. Після оплати — модерація.'
          : 'Тарифы как в Telegram-боте. После оплаты — модерация.'}
      </p>

      {!hasContact ? (
        <p className="mt-4 rounded-2xl border border-[var(--tg-olive)]/20 bg-[var(--tg-lime-soft)] px-4 py-3 text-[13px] leading-relaxed text-[var(--tg-ink)]">
          {uk
            ? 'Додайте телефон або Telegram у профілі, щоб покупці могли з вами звʼязатися.'
            : 'Добавьте телефон или Telegram в профиле, чтобы покупатели могли с вами связаться.'}{' '}
          <Link href={withLang('/profile/edit', lang)} className="font-semibold text-[var(--tg-olive)] underline">
            {uk ? 'Редагувати профіль' : 'Редактировать профиль'}
          </Link>
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-600">
          {error}
        </p>
      ) : null}

      <section className="tg-section-card mt-6">
        <h2 className="tg-section-title">{uk ? 'Фото' : 'Фото'}</h2>
        <p className="tg-section-subtitle">
          {uk
            ? 'Перше фото — обкладинка. Можна перетягувати.'
            : 'Первое фото — обложка. Можно перетаскивать.'}
        </p>
        <div className="mt-4">
          <ListingPhotoGrid
            items={photos}
            onAdd={addPhotos}
            onRemove={(index) => setPhotos((prev) => prev.filter((_, i) => i !== index))}
            onMove={(from, to) => {
              setPhotos((prev) => {
                const copy = [...prev];
                const [item] = copy.splice(from, 1);
                copy.splice(to, 0, item);
                return copy;
              });
            }}
            coverLabel={uk ? 'Обкладинка' : 'Обложка'}
            addLabel={uk ? 'Додати фото' : 'Добавить фото'}
            addMoreLabel={uk ? 'Додати ще фото' : 'Добавить ещё фото'}
            emptyHint={
              uk
                ? 'Перетягніть фото сюди або натисніть «Додати»'
                : 'Перетащите фото сюда или нажмите «Добавить»'
            }
            reorderHint={
              uk
                ? 'Тримайте й пересувайте, щоб змінити порядок'
                : 'Удерживайте и перемещайте, чтобы изменить порядок'
            }
          />
        </div>
      </section>

      <section className="tg-section-card mt-4 space-y-4">
        <div>
          <h2 className="tg-section-title">{uk ? 'Деталі' : 'Детали'}</h2>
          <p className="tg-section-subtitle">
            {uk ? 'Назва, опис і місто публікації' : 'Название, описание и город публикации'}
          </p>
        </div>
        <label className="block">
          <span className="tg-field-label">{uk ? 'Назва' : 'Название'}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, LISTING_TITLE_MAX))}
            className="tg-field"
            required
          />
        </label>
        <label className="block">
          <span className="tg-field-label">{uk ? 'Опис' : 'Описание'}</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, LISTING_DESCRIPTION_MAX))}
            rows={5}
            className="tg-field"
            required
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="tg-field-label">
              {uk ? 'Ціна послуги (€)' : 'Цена услуги (€)'}
            </span>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              className="tg-field"
            />
          </label>
          <CitySearchField
            value={location}
            onChange={setLocation}
            lang={lang}
            label={uk ? 'Місто' : 'Город'}
            required
          />
        </div>
      </section>

      <section className="tg-section-card mt-4">
        <h2 className="tg-section-title">{uk ? 'Тарифи публікації' : 'Тарифы публикации'}</h2>
        <p className="tg-section-subtitle">
          {uk ? 'Оберіть опції для поста в каналі' : 'Выберите опции для поста в канале'}
        </p>
        <div className="mt-4 space-y-2">
          {(Object.keys(CHANNEL_TARIFF_PRICES) as ChannelTariff[]).map((key) => {
            const checked = tariffs.includes(key);
            const priceEur = CHANNEL_TARIFF_PRICES[key];
            return (
              <label
                key={key}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-colors ${
                  checked
                    ? 'border-[var(--tg-olive)]/30 bg-[var(--tg-lime-soft)]/60'
                    : 'border-[var(--tg-border)] hover:bg-[var(--tg-surface)]/60'
                }`}
              >
                <span className="tg-check-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={key === 'standard'}
                    onChange={() => toggleTariff(key)}
                  />
                  {uk ? TARIFF_META[key].uk : TARIFF_META[key].ru}
                </span>
                <span className="text-[13px] font-semibold tabular-nums text-[var(--tg-olive)]">
                  {priceEur === 0 ? (uk ? 'Безкоштовно' : 'Бесплатно') : `€${priceEur}`}
                </span>
              </label>
            );
          })}
        </div>

        {total > 0 ? (
          <div className="mt-4 flex flex-wrap gap-4 text-[13px]">
            <label className="tg-check-row">
              <input
                type="radio"
                checked={paymentMethod === 'direct'}
                onChange={() => setPaymentMethod('direct')}
              />
              MonoPay
            </label>
            <label className="tg-check-row">
              <input
                type="radio"
                checked={paymentMethod === 'balance'}
                onChange={() => setPaymentMethod('balance')}
              />
              {uk ? 'З балансу' : 'С баланса'}
            </label>
          </div>
        ) : null}

        <p className="mt-4 text-[16px] font-bold tabular-nums tracking-tight text-[var(--tg-ink)]">
          {uk ? 'Разом' : 'Итого'}: €{total.toFixed(2)}
        </p>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--tg-border)] bg-white/95 px-4 py-3.5 backdrop-blur-md safe-bottom sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <button
          type="submit"
          disabled={loading}
          className="tg-btn-lime mx-auto flex h-12 w-full max-w-3xl justify-center text-[15px] disabled:opacity-50"
        >
          {loading
            ? uk
              ? 'Надсилаємо…'
              : 'Отправляем…'
            : total > 0
              ? uk
                ? `Оплатити €${total.toFixed(2)} і надіслати`
                : `Оплатить €${total.toFixed(2)} и отправить`
              : uk
                ? 'Надіслати на модерацію'
                : 'Отправить на модерацию'}
        </button>
      </div>
    </form>
  );
}
