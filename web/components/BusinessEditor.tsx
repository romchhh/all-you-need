'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { WEB_CATEGORIES } from '@/lib/categories';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';
import { BUSINESS_PLANS } from '@/lib/payments/businessConstants';
import {
  DEFAULT_WORKING_HOURS_EXPORT,
  WEEKDAY_KEYS,
  serializeWorkingHoursSettings,
  parseWorkingHoursSettings,
  type WorkingHoursSettings,
  type WeekdayKey,
} from '@/lib/working-hours';
import { parsePortfolioItems, parseListingDisplayConfig } from '@/lib/business-settings';

function mediaPreview(path: string | null | undefined): string | null {
  if (!path) return null;
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:') ||
    path.startsWith('data:') ||
    path.startsWith('/api/images/')
  ) {
    return path;
  }
  if (path.startsWith('/')) return `/api/images${path}`;
  return `/api/images/${path}`;
}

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
  logo?: string | null;
  coverImage?: string | null;
  subscriptionStatus?: string | null;
  isPublished?: boolean;
  workingHours?: string | null;
  portfolioImages?: string | null;
  linkedListingIds?: string | null;
};

type ListingOption = { id: number; title: string; profileType: string | null };

export function BusinessEditor({
  t,
  lang,
  initial,
  listings = [],
}: {
  t: WebLocale;
  lang: string;
  initial?: Initial;
  listings?: ListingOption[];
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
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(mediaPreview(initial?.logo));
  const [coverPreview, setCoverPreview] = useState<string | null>(
    mediaPreview(initial?.coverImage),
  );
  const [status, setStatus] = useState(initial?.subscriptionStatus || 'draft');
  const [hours, setHours] = useState<WorkingHoursSettings>(() =>
    parseWorkingHoursSettings(initial?.workingHours),
  );
  const [portfolioKeep, setPortfolioKeep] = useState(() =>
    parsePortfolioItems(initial?.portfolioImages).map((i) => ({
      url: mediaPreview(i.url) || i.url,
      description: i.description,
    })),
  );
  const [portfolioFiles, setPortfolioFiles] = useState<File[]>([]);
  const displayCfg = parseListingDisplayConfig(initial?.linkedListingIds);
  const [listingMode, setListingMode] = useState<'all' | 'manual'>(displayCfg.mode);
  const [selectedListingIds, setSelectedListingIds] = useState<number[]>(displayCfg.ids);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);

  const dayLabels: Record<WeekdayKey, string> = uk
    ? { mon: 'Пн', tue: 'Вт', wed: 'Ср', thu: 'Чт', fri: 'Пт', sat: 'Сб', sun: 'Нд' }
    : { mon: 'Пн', tue: 'Вт', wed: 'Ср', thu: 'Чт', fri: 'Пт', sat: 'Сб', sun: 'Вс' };

  const isActive = status === 'active';
  const proPrice = BUSINESS_PLANS.business_pro.price;

  const statusLabel = useMemo(() => {
    if (isActive) return uk ? 'Активна підписка' : 'Активная подписка';
    if (status === 'expired') return uk ? 'Підписка закінчилась' : 'Подписка истекла';
    return uk ? 'Чернетка — не опубліковано' : 'Черновик — не опубликовано';
  }, [isActive, status, uk]);

  function onPickLogo(file: File | null) {
    setLogoFile(file);
    if (file) setLogoPreview(URL.createObjectURL(file));
  }

  function onPickCover(file: File | null) {
    setCoverFile(file);
    if (file) setCoverPreview(URL.createObjectURL(file));
  }

  async function saveProfile(): Promise<boolean> {
    const fd = new FormData();
    fd.append('businessName', businessName);
    fd.append('category', category);
    fd.append('description', description);
    fd.append('city', city);
    fd.append('address', address);
    fd.append('telegram', telegram);
    fd.append('phone', phone);
    fd.append('instagram', instagram);
    fd.append('website', website);
    fd.append('serviceArea', serviceArea);
    fd.append('workingHours', serializeWorkingHoursSettings(hours));
    fd.append('portfolioKeep', JSON.stringify(portfolioKeep.map((p) => ({
      url: p.url.replace(/^\/api\/images/, ''),
      description: p.description,
    }))));
    fd.append('listingDisplayMode', listingMode);
    fd.append('listingIds', JSON.stringify(selectedListingIds));
    if (logoFile) fd.append('logo', logoFile);
    if (coverFile) fd.append('coverImage', coverFile);
    for (const f of portfolioFiles) fd.append('portfolioNew', f);

    const res = await fetch('/api/business-profile', { method: 'PUT', body: fd });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || t.authError);
      return false;
    }
    if (data.subscriptionStatus) setStatus(data.subscriptionStatus);
    if (data.logo) setLogoPreview(data.logo);
    if (data.coverImage) setCoverPreview(data.coverImage);
    if (Array.isArray(data.portfolioImages)) setPortfolioKeep(data.portfolioImages);
    setLogoFile(null);
    setCoverFile(null);
    setPortfolioFiles([]);
    return true;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const ok = await saveProfile();
      if (!ok) return;
      setInfo(
        uk
          ? 'Збережено як чернетку. Опублікуйте після оплати підписки.'
          : 'Сохранено как черновик. Опубликуйте после оплаты подписки.',
      );
      router.refresh();
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  async function onSubscribe(plan: 'business' | 'business_pro', paymentMethod: 'direct' | 'balance') {
    setError('');
    setInfo('');
    setPaying(true);
    try {
      const saved = await saveProfile();
      if (!saved) return;

      const res = await fetch('/api/business-profile/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, paymentMethod, lang: uk ? 'uk' : 'ru' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      if (data.pageUrl) {
        window.location.href = data.pageUrl;
        return;
      }
      if (data.activated) {
        setStatus('active');
        setInfo(uk ? 'Бізнес-профіль активовано' : 'Бизнес-профиль активирован');
        router.refresh();
      }
    } catch {
      setError(t.authError);
    } finally {
      setPaying(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-[28px] font-bold tracking-tight text-[var(--tg-ink)]">{t.businessCabinet}</h1>
      <p className="text-[13px] text-[var(--tg-muted)]">{t.businessCtaSubtitle}</p>
      <p
        className={`rounded-xl px-3 py-2 text-[13px] ${
          isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'
        }`}
      >
        {statusLabel}
      </p>
      {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{error}</p> : null}
      {info ? <p className="rounded-xl bg-[#f3f8eb] px-3 py-2 text-[13px] text-[#3F5331]">{info}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-2 rounded-2xl border border-dashed border-[var(--tg-border)] p-3">
          <span className="text-[12px] font-semibold text-[var(--tg-ink)]">
            {uk ? 'Логотип *' : 'Логотип *'}
          </span>
          {logoPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoPreview} alt="" className="h-20 w-20 rounded-2xl object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#f3f4f2] text-[11px] text-[var(--tg-muted)]">
              {uk ? 'Немає' : 'Нет'}
            </div>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => onPickLogo(e.target.files?.[0] || null)}
            className="block w-full text-[12px]"
          />
        </label>
        <label className="block space-y-2 rounded-2xl border border-dashed border-[var(--tg-border)] p-3">
          <span className="text-[12px] font-semibold text-[var(--tg-ink)]">
            {uk ? 'Обкладинка' : 'Обложка'}
          </span>
          {coverPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverPreview} alt="" className="h-20 w-full rounded-2xl object-cover" />
          ) : (
            <div className="flex h-20 items-center justify-center rounded-2xl bg-[#f3f4f2] text-[11px] text-[var(--tg-muted)]">
              {uk ? 'Опційно' : 'Опционально'}
            </div>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => onPickCover(e.target.files?.[0] || null)}
            className="block w-full text-[12px]"
          />
        </label>
      </div>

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

      <div className="space-y-2 rounded-[22px] border border-[var(--tg-border)] bg-[#fafbf8] p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[14px] font-semibold text-[var(--tg-ink)]">
            {uk ? 'Години роботи' : 'Часы работы'}
          </p>
          <label className="flex items-center gap-2 text-[12px] text-[var(--tg-muted)]">
            <input
              type="checkbox"
              checked={hours.show}
              onChange={(e) => setHours((h) => ({ ...h, show: e.target.checked }))}
            />
            {uk ? 'Показувати' : 'Показывать'}
          </label>
        </div>
        {hours.show
          ? WEEKDAY_KEYS.map((key) => {
              const day = hours.days[key];
              return (
                <div key={key} className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="w-8 font-medium">{dayLabels[key]}</span>
                  <label className="flex items-center gap-1 text-[12px]">
                    <input
                      type="checkbox"
                      checked={day.open}
                      onChange={(e) =>
                        setHours((h) => ({
                          ...h,
                          days: { ...h.days, [key]: { ...day, open: e.target.checked } },
                        }))
                      }
                    />
                    {uk ? 'відкр.' : 'откр.'}
                  </label>
                  <input
                    type="time"
                    value={day.from}
                    disabled={!day.open}
                    onChange={(e) =>
                      setHours((h) => ({
                        ...h,
                        days: { ...h.days, [key]: { ...day, from: e.target.value } },
                      }))
                    }
                    className="rounded-lg border border-[var(--tg-border)] px-2 py-1 text-[12px]"
                  />
                  <span>—</span>
                  <input
                    type="time"
                    value={day.to}
                    disabled={!day.open}
                    onChange={(e) =>
                      setHours((h) => ({
                        ...h,
                        days: { ...h.days, [key]: { ...day, to: e.target.value } },
                      }))
                    }
                    className="rounded-lg border border-[var(--tg-border)] px-2 py-1 text-[12px]"
                  />
                </div>
              );
            })
          : null}
        <button
          type="button"
          className="text-[11px] text-[var(--tg-muted)] underline"
          onClick={() => setHours(DEFAULT_WORKING_HOURS_EXPORT)}
        >
          {uk ? 'Скинути за замовчуванням' : 'Сбросить по умолчанию'}
        </button>
      </div>

      <div className="space-y-2 rounded-[22px] border border-[var(--tg-border)] p-4">
        <p className="text-[14px] font-semibold text-[var(--tg-ink)]">
          {uk ? 'Портфоліо' : 'Портфолио'}
        </p>
        <div className="flex flex-wrap gap-2">
          {portfolioKeep.map((item, idx) => (
            <div key={`${item.url}-${idx}`} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.url} alt="" className="h-16 w-16 rounded-xl object-cover" />
              <button
                type="button"
                className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-[10px] text-white"
                onClick={() => setPortfolioKeep((prev) => prev.filter((_, i) => i !== idx))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => setPortfolioFiles(Array.from(e.target.files || []).slice(0, 12))}
          className="block w-full text-[12px]"
        />
      </div>

      {listings.length > 0 ? (
        <div className="space-y-2 rounded-[22px] border border-[var(--tg-border)] p-4">
          <p className="text-[14px] font-semibold text-[var(--tg-ink)]">
            {uk ? 'Вітрина оголошень' : 'Витрина объявлений'}
          </p>
          <select
            value={listingMode}
            onChange={(e) => setListingMode(e.target.value as 'all' | 'manual')}
            className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-2.5 text-[13px]"
          >
            <option value="all">{uk ? 'Усі оголошення' : 'Все объявления'}</option>
            <option value="manual">{uk ? 'Обрані вручну' : 'Выбранные вручную'}</option>
          </select>
          {listingMode === 'manual' ? (
            <ul className="max-h-48 space-y-1 overflow-y-auto text-[13px]">
              {listings.map((l) => (
                <li key={l.id}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedListingIds.includes(l.id)}
                      onChange={(e) => {
                        setSelectedListingIds((prev) =>
                          e.target.checked
                            ? [...prev, l.id]
                            : prev.filter((id) => id !== l.id),
                        );
                      }}
                    />
                    <span className="truncate">{l.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={loading || paying}
        className="w-full rounded-full border border-[var(--tg-border)] bg-white px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
      >
        {loading
          ? uk
            ? 'Зберігаємо…'
            : 'Сохраняем…'
          : uk
            ? 'Зберегти чернетку'
            : 'Сохранить черновик'}
      </button>

      {!isActive ? (
        <div className="space-y-3 rounded-[22px] border border-[var(--tg-border)] bg-[#fafbf8] p-4">
          <p className="text-[14px] font-semibold text-[var(--tg-ink)]">
            {uk ? 'Опублікувати профіль' : 'Опубликовать профиль'}
          </p>
          <p className="text-[12px] text-[var(--tg-muted)]">
            {uk
              ? 'Без оплати профіль лишається чернеткою. Business Pro — 9.90 € / місяць.'
              : 'Без оплаты профиль остаётся черновиком. Business Pro — 9.90 € / месяц.'}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={loading || paying}
              onClick={() => void onSubscribe('business', 'direct')}
              className="flex-1 rounded-full border border-[var(--tg-border)] px-4 py-3 text-[13px] font-semibold disabled:opacity-60"
            >
              {uk ? 'Безкоштовний план' : 'Бесплатный план'}
            </button>
            <button
              type="button"
              disabled={loading || paying}
              onClick={() => void onSubscribe('business_pro', 'direct')}
              className="flex-1 rounded-full bg-[var(--tg-lime)] px-4 py-3 text-[13px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
            >
              {paying
                ? uk
                  ? 'Оплата…'
                  : 'Оплата…'
                : uk
                  ? `Business Pro · ${proPrice.toFixed(2)} €`
                  : `Business Pro · ${proPrice.toFixed(2)} €`}
            </button>
          </div>
          <button
            type="button"
            disabled={loading || paying}
            onClick={() => void onSubscribe('business_pro', 'balance')}
            className="w-full text-center text-[12px] font-medium text-[var(--tg-muted)] underline disabled:opacity-60"
          >
            {uk ? 'Сплатити Pro з балансу' : 'Оплатить Pro с баланса'}
          </button>
        </div>
      ) : (
        <p className="text-center text-[13px] text-[var(--tg-muted)]">
          <a href={withLang('/profile', lang)} className="underline">
            {uk ? 'До профілю' : 'К профилю'}
          </a>
        </p>
      )}
    </form>
  );
}
