'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { WEB_CATEGORIES } from '@/lib/categories';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';

type Initial = {
  businessName?: string;
  category?: string;
  subcategory?: string | null;
  description?: string;
  city?: string;
  address?: string | null;
  telegram?: string | null;
  phone?: string | null;
  instagram?: string | null;
  website?: string | null;
  serviceArea?: string;
};

export function BusinessEditor({
  t,
  lang,
  initial,
}: {
  t: WebLocale;
  lang: string;
  initial?: Initial;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [businessName, setBusinessName] = useState(initial?.businessName || '');
  const [category, setCategory] = useState(initial?.category || 'services_work');
  const [description, setDescription] = useState(initial?.description || '');
  const [city, setCity] = useState(initial?.city || 'Berlin');
  const [address, setAddress] = useState(initial?.address || '');
  const [telegram, setTelegram] = useState(initial?.telegram || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [instagram, setInstagram] = useState(initial?.instagram || '');
  const [website, setWebsite] = useState(initial?.website || '');
  const [serviceArea, setServiceArea] = useState(initial?.serviceArea || 'city_only');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/business-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          category,
          description,
          city,
          address,
          telegram,
          phone,
          instagram,
          website,
          serviceArea,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      router.push(withLang('/profile', lang));
      router.refresh();
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)]">{t.businessCabinet}</h1>
      <p className="text-[13px] text-[var(--tg-muted)]">{t.businessCtaSubtitle}</p>
      {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{error}</p> : null}

      <input
        value={businessName}
        onChange={(e) => setBusinessName(e.target.value)}
        placeholder={uk ? 'Назва бізнесу' : 'Название бизнеса'}
        required
        maxLength={80}
        className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px] outline-none focus:border-[var(--tg-lime)]"
      />
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
      >
        {WEB_CATEGORIES.map((c) => (
          <option key={c.id} value={c.dbIds[0]}>
            {t.categories[c.localeKey]}
          </option>
        ))}
      </select>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={t.description}
        required
        rows={5}
        className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px] outline-none focus:border-[var(--tg-lime)]"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder={uk ? 'Місто' : 'Город'}
          required
          className="rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
        />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder={uk ? 'Адреса' : 'Адрес'}
          className="rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
        />
      </div>
      <select
        value={serviceArea}
        onChange={(e) => setServiceArea(e.target.value)}
        className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
      >
        <option value="city_only">{uk ? 'Лише місто' : 'Только город'}</option>
        <option value="city_radius">{uk ? 'Місто + околиці' : 'Город + окрестности'}</option>
        <option value="all_germany">{uk ? 'Вся Німеччина' : 'Вся Германия'}</option>
      </select>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          value={telegram}
          onChange={(e) => setTelegram(e.target.value)}
          placeholder="Telegram"
          className="rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={uk ? 'Телефон' : 'Телефон'}
          className="rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
        />
        <input
          value={instagram}
          onChange={(e) => setInstagram(e.target.value)}
          placeholder="Instagram"
          className="rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
        />
        <input
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          placeholder={uk ? 'Сайт' : 'Сайт'}
          className="rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px]"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-[var(--tg-lime)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
      >
        {loading ? (uk ? 'Зберігаємо…' : 'Сохраняем…') : t.save}
      </button>
    </form>
  );
}
