'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ListingPhotoGrid, type PhotoItem } from '@/components/ListingPhotoGrid';
import { HEADER_CITIES } from '@/lib/cities';
import {
  compressImageOnClient,
  fileToDataUrl,
  LISTING_DESCRIPTION_MAX,
  LISTING_MAX_PHOTOS,
  LISTING_TITLE_MAX,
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

export function ChannelListingEditor({ lang }: { lang: string }) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState('Hamburg');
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

  async function addPhotos(fileList: FileList | null) {
    if (!fileList?.length) return;
    const slots = LISTING_MAX_PHOTOS - photos.length;
    const files = Array.from(fileList).slice(0, slots);
    const next: PhotoItem[] = [];
    for (const file of files) {
      try {
        const compressed = await compressImageOnClient(file);
        const dataUrl = await fileToDataUrl(compressed);
        next.push({ id: nextPhotoId('ch'), preview: dataUrl, file: compressed });
      } catch {
        /* skip */
      }
    }
    if (next.length) setPhotos((prev) => [...prev, ...next].slice(0, LISTING_MAX_PHOTOS));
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
          images: photos.map((p) => p.preview),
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

  const fieldClass =
    'w-full rounded-2xl border border-[var(--tg-border)] bg-white px-4 py-3 text-[14px] text-[var(--tg-ink)] outline-none focus:border-[var(--tg-olive)]';

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl pb-28">
      <Link
        href={withLang('/sell', lang)}
        className="text-[13px] font-medium text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
      >
        ← {uk ? 'Назад' : 'Назад'}
      </Link>
      <h1 className="mt-2 text-[28px] font-bold tracking-tight text-[var(--tg-ink)]">
        {uk ? 'Публікація в канал' : 'Публикация в канал'}
      </h1>
      <p className="mt-1 text-[13px] text-[var(--tg-muted)]">
        {uk
          ? 'Тарифи як у Telegram-боті. Після оплати — модерація.'
          : 'Тарифы как в Telegram-боте. После оплаты — модерация.'}
      </p>

      {error ? (
        <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-600">{error}</p>
      ) : null}

      <section className="mt-6 rounded-[24px] border border-[var(--tg-border)] bg-white p-4 sm:p-6">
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
          addLabel={uk ? 'Додати' : 'Добавить'}
        />
      </section>

      <section className="mt-4 space-y-4 rounded-[24px] border border-[var(--tg-border)] bg-white p-4 sm:p-6">
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[var(--tg-olive)]">
            {uk ? 'Назва' : 'Название'}
          </span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, LISTING_TITLE_MAX))}
            className={fieldClass}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[var(--tg-olive)]">
            {uk ? 'Опис' : 'Описание'}
          </span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, LISTING_DESCRIPTION_MAX))}
            rows={5}
            className={fieldClass}
            required
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-semibold text-[var(--tg-olive)]">
              {uk ? 'Ціна послуги (€)' : 'Цена услуги (€)'}
            </span>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-semibold text-[var(--tg-olive)]">
              {uk ? 'Місто' : 'Город'}
            </span>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={fieldClass}
            >
              {HEADER_CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {uk ? c.uk : c.ru}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="mt-4 rounded-[24px] border border-[var(--tg-border)] bg-white p-4 sm:p-6">
        <h2 className="text-[16px] font-bold text-[var(--tg-ink)]">
          {uk ? 'Тарифи публікації' : 'Тарифы публикации'}
        </h2>
        <div className="mt-3 space-y-2">
          {(Object.keys(CHANNEL_TARIFF_PRICES) as ChannelTariff[]).map((key) => {
            const checked = tariffs.includes(key);
            const priceEur = CHANNEL_TARIFF_PRICES[key];
            return (
              <label
                key={key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--tg-border)] px-4 py-3"
              >
                <span className="inline-flex items-center gap-2 text-[13px] text-[var(--tg-ink)]">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={key === 'standard'}
                    onChange={() => toggleTariff(key)}
                  />
                  {uk ? TARIFF_META[key].uk : TARIFF_META[key].ru}
                </span>
                <span className="text-[13px] font-semibold text-[var(--tg-olive)]">
                  {priceEur === 0 ? (uk ? 'Безкоштовно' : 'Бесплатно') : `€${priceEur}`}
                </span>
              </label>
            );
          })}
        </div>

        {total > 0 ? (
          <div className="mt-4 flex flex-wrap gap-4 text-[13px]">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="radio"
                checked={paymentMethod === 'direct'}
                onChange={() => setPaymentMethod('direct')}
              />
              MonoPay
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="radio"
                checked={paymentMethod === 'balance'}
                onChange={() => setPaymentMethod('balance')}
              />
              {uk ? 'З балансу' : 'С баланса'}
            </label>
          </div>
        ) : null}

        <p className="mt-4 text-[15px] font-bold text-[var(--tg-ink)]">
          {uk ? 'Разом' : 'Итого'}: €{total.toFixed(2)}
        </p>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--tg-border)] bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <button
          type="submit"
          disabled={loading}
          className="mx-auto flex h-12 w-full max-w-3xl items-center justify-center rounded-full bg-[var(--tg-lime)] text-[15px] font-semibold text-[var(--tg-ink)] disabled:opacity-50"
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
