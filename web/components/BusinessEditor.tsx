'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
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
import { CitySearchField } from '@/components/CitySearchField';
import {
  BUSINESS_SPHERE_IDS,
  MAX_BUSINESS_DIRECTIONS,
  getBusinessDirectionLabel,
  getBusinessSphereLabel,
  getDirectionsForSphere,
  isValidBusinessSphere,
  legacyFieldsToBusinessActivity,
  resolveBusinessSphere,
  serializeBusinessDirections,
  toCustomDirection,
} from '@/lib/business-spheres';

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
  serviceRadiusKm?: number | null;
  logo?: string | null;
  coverImage?: string | null;
  subscriptionStatus?: string | null;
  plan?: string | null;
  subscriptionEndsAt?: string | null;
  subscriptionAutoRenew?: boolean | null;
  isPublished?: boolean;
  moderationStatus?: string | null;
  rejectionReason?: string | null;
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
  const initialActivity = legacyFieldsToBusinessActivity(initial?.category, initial?.subcategory);
  const [businessName, setBusinessName] = useState(initial?.businessName || '');
  const [category, setCategory] = useState(resolveBusinessSphere(initialActivity.sphere));
  const [directions, setDirections] = useState<string[]>(initialActivity.directions);
  const [customDirection, setCustomDirection] = useState('');
  const [serviceRadiusKm, setServiceRadiusKm] = useState(
    initial?.serviceRadiusKm != null ? String(initial.serviceRadiusKm) : '',
  );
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
  const [moderationStatus, setModerationStatus] = useState(initial?.moderationStatus || 'approved');
  const rejectionReason = initial?.rejectionReason || '';
  const [plan, setPlan] = useState(
    (initial?.plan || '').toLowerCase() === 'business_pro' ? 'business_pro' : 'business',
  );
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState<string | null>(
    initial?.subscriptionEndsAt || null,
  );
  const [autoRenew, setAutoRenew] = useState(initial?.subscriptionAutoRenew !== false);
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
  const isPro = plan === 'business_pro';
  const proPrice = BUSINESS_PLANS.business_pro.price;
  const endsMs = subscriptionEndsAt ? new Date(subscriptionEndsAt).getTime() : NaN;
  const proStillPaid =
    isPro && isActive && (!Number.isFinite(endsMs) || endsMs > Date.now());
  const endsLabel =
    subscriptionEndsAt && Number.isFinite(endsMs)
      ? new Date(subscriptionEndsAt).toLocaleDateString(uk ? 'uk-UA' : 'ru-RU', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : null;

  const statusLabel = useMemo(() => {
    if (moderationStatus === 'pending') {
      return uk ? 'На модерації' : 'На модерации';
    }
    if (moderationStatus === 'rejected') {
      return uk ? 'Відхилено' : 'Отклонён';
    }
    if (isPro && isActive) {
      return uk ? 'Business Pro · активний' : 'Business Pro · активен';
    }
    if (isActive) return uk ? 'Business · активний' : 'Business · активен';
    if (status === 'expired') return uk ? 'Підписка закінчилась' : 'Подписка истекла';
    return uk ? 'Чернетка — не опубліковано' : 'Черновик — не опубликовано';
  }, [isActive, isPro, moderationStatus, status, uk]);

  function onPickLogo(file: File | null) {
    setLogoFile(file);
    if (file) setLogoPreview(URL.createObjectURL(file));
  }

  function onPickCover(file: File | null) {
    setCoverFile(file);
    if (file) setCoverPreview(URL.createObjectURL(file));
  }

  async function saveProfile(): Promise<boolean> {
    if (!category) {
      setError(uk ? 'Оберіть сферу бізнесу' : 'Выберите сферу бизнеса');
      return false;
    }
    if (directions.length === 0) {
      setError(uk ? 'Оберіть хоча б один напрям' : 'Выберите хотя бы одно направление');
      return false;
    }
    const fd = new FormData();
    fd.append('businessName', businessName);
    fd.append('category', category);
    fd.append('subcategory', serializeBusinessDirections(directions) || '');
    fd.append('description', description);
    fd.append('city', city);
    fd.append('address', address);
    fd.append('telegram', telegram);
    fd.append('phone', phone);
    fd.append('instagram', instagram);
    fd.append('website', website);
    fd.append('serviceArea', serviceArea);
    if (serviceArea === 'city_radius' && serviceRadiusKm.trim()) {
      fd.append('serviceRadiusKm', serviceRadiusKm.trim());
    }
    fd.append('workingHours', serializeWorkingHoursSettings(hours));
    fd.append(
      'portfolioKeep',
      JSON.stringify(
        portfolioKeep.map((p) => ({
          url: p.url.replace(/^\/api\/images/, ''),
          description: p.description,
        })),
      ),
    );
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
      if (status === 'active') setModerationStatus('pending');
      setInfo(
        status === 'active'
          ? uk
            ? 'Збережено і надіслано на перевірку. Вітрина з’явиться після модерації.'
            : 'Сохранено и отправлено на проверку. Витрина появится после модерации.'
          : uk
            ? 'Збережено. Опублікуйте безкоштовний Business або оформіть Pro.'
            : 'Сохранено. Опубликуйте бесплатный Business или оформите Pro.',
      );
      router.refresh();
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  async function onSubscribe(
    nextPlan: 'business' | 'business_pro',
    paymentMethod: 'direct' | 'balance',
  ) {
    setError('');
    setInfo('');
    setPaying(true);
    try {
      const saved = await saveProfile();
      if (!saved) return;

      const res = await fetch('/api/business-profile/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: nextPlan, paymentMethod, lang: uk ? 'uk' : 'ru' }),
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
      if (data.scheduled) {
        setAutoRenew(false);
        setInfo(
          uk
            ? `Pro залишиться активним до кінця оплаченого періоду${endsLabel ? ` (${endsLabel})` : ''}, потім ви перейдете на безкоштовний Business.`
            : `Pro останется активным до конца оплаченного периода${endsLabel ? ` (${endsLabel})` : ''}, затем вы перейдёте на бесплатный Business.`,
        );
        router.refresh();
        return;
      }
      if (data.activated || data.downgraded) {
        setStatus('active');
        setPlan(nextPlan === 'business_pro' ? 'business_pro' : 'business');
        if (nextPlan === 'business') {
          setSubscriptionEndsAt(null);
          setAutoRenew(true);
        }
        if (data.moderationStatus) setModerationStatus(String(data.moderationStatus));
        else if (!data.already && !data.scheduled) setModerationStatus('pending');
        setInfo(
          data.moderationStatus === 'approved'
            ? nextPlan === 'business_pro'
              ? uk
                ? 'Business Pro активовано'
                : 'Business Pro активирован'
              : uk
                ? 'Перейшли на безкоштовний Business'
                : 'Перешли на бесплатный Business'
            : uk
              ? 'Профіль надіслано на модерацію. Вітрина з’явиться після перевірки.'
              : 'Профиль отправлен на модерацию. Витрина появится после проверки.',
        );
        router.refresh();
      }
    } catch {
      setError(t.authError);
    } finally {
      setPaying(false);
    }
  }

  async function setProAutoRenew(next: boolean) {
    setError('');
    setInfo('');
    setPaying(true);
    try {
      const res = await fetch('/api/business-profile/auto-renew', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoRenew: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      setAutoRenew(next);
      setInfo(
        next
          ? uk
            ? 'Автопродовження Pro увімкнено'
            : 'Автопродление Pro включено'
          : uk
            ? `Pro залишиться активним до кінця оплаченого періоду${endsLabel ? ` (${endsLabel})` : ''}, потім ви перейдете на безкоштовний Business.`
            : `Pro останется активным до конца оплаченного периода${endsLabel ? ` (${endsLabel})` : ''}, затем вы перейдёте на бесплатный Business.`,
      );
      router.refresh();
    } catch {
      setError(t.authError);
    } finally {
      setPaying(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-5xl space-y-4 pb-28">
      <div className="mb-2">
        <h1 className="tg-page-title">{t.businessCabinet}</h1>
        <p className="tg-page-lead">
          {initial?.businessName
            ? uk
              ? 'Дані, контакти, портфоліо і тариф.'
              : 'Данные, контакты, портфолио и тариф.'
            : t.businessCtaSubtitle}
        </p>
      </div>

      <p
        className={`rounded-2xl px-4 py-3 text-[13px] font-medium leading-relaxed ${
          isActive && moderationStatus === 'approved'
            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100'
            : 'bg-amber-50 text-amber-950 ring-1 ring-amber-100'
        }`}
      >
        {statusLabel}
      </p>
      {moderationStatus === 'rejected' && rejectionReason ? (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-600">
          {rejectionReason}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-600">
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="rounded-2xl bg-[var(--tg-lime-soft)] px-4 py-3 text-[13px] leading-relaxed text-[var(--tg-olive)]">
          {info}
        </p>
      ) : null}

      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
      <section className="tg-section-card">
        <h2 className="tg-section-title">{uk ? 'Медіа' : 'Медиа'}</h2>
        <p className="tg-section-subtitle">
          {uk ? 'Логотип обовʼязковий для публікації' : 'Логотип обязателен для публикации'}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="tg-media-drop cursor-pointer">
            <span className="tg-field-label mb-0">{uk ? 'Логотип *' : 'Логотип *'}</span>
            {logoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoPreview}
                alt=""
                className="h-24 w-24 rounded-2xl object-cover ring-1 ring-[var(--tg-border)]"
              />
            ) : (
              <div className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-2xl bg-[var(--tg-surface)] text-[var(--tg-muted)]">
                <ImagePlus size={20} />
                <span className="text-[10px] font-medium">{uk ? 'Обрати' : 'Выбрать'}</span>
              </div>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => onPickLogo(e.target.files?.[0] || null)}
            />
          </label>
          <label className="tg-media-drop cursor-pointer">
            <span className="tg-field-label mb-0">{uk ? 'Обкладинка' : 'Обложка'}</span>
            {coverPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverPreview}
                alt=""
                className="h-24 w-full rounded-2xl object-cover ring-1 ring-[var(--tg-border)]"
              />
            ) : (
              <div className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl bg-[var(--tg-surface)] text-[var(--tg-muted)]">
                <ImagePlus size={20} />
                <span className="text-[10px] font-medium">{uk ? 'Опційно' : 'Опционально'}</span>
              </div>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => onPickCover(e.target.files?.[0] || null)}
            />
          </label>
        </div>
      </section>

      <section className="tg-section-card space-y-4">
        <div>
          <h2 className="tg-section-title">{uk ? 'Про бізнес' : 'О бизнесе'}</h2>
          <p className="tg-section-subtitle">
            {uk ? 'Назва, категорія та опис профілю' : 'Название, категория и описание профиля'}
          </p>
        </div>
        <label className="block">
          <span className="tg-field-label">{uk ? 'Назва бізнесу' : 'Название бизнеса'}</span>
          <input
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder={uk ? 'Назва бізнесу' : 'Название бизнеса'}
            required
            maxLength={80}
            className="tg-field"
          />
        </label>
        <label className="block">
          <span className="tg-field-label">{uk ? 'Сфера' : 'Сфера'}</span>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setDirections([]);
            }}
            className="tg-field"
            required
          >
            <option value="">{uk ? 'Оберіть сферу' : 'Выберите сферу'}</option>
            {!isValidBusinessSphere(category) && category ? (
              <option value={category}>{category}</option>
            ) : null}
            {BUSINESS_SPHERE_IDS.map((id) => (
              <option key={id} value={id}>
                {getBusinessSphereLabel(id, uk ? 'uk' : 'ru')}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className="tg-field-label">
            {uk ? 'Напрями' : 'Направления'}
            <span className="ml-1 font-medium text-[var(--tg-muted)]">
              ({directions.length}/{MAX_BUSINESS_DIRECTIONS})
            </span>
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {getDirectionsForSphere(category).map((id) => {
              const active = directions.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    setDirections((prev) =>
                      prev.includes(id)
                        ? prev.filter((item) => item !== id)
                        : prev.length >= MAX_BUSINESS_DIRECTIONS
                          ? prev
                          : [...prev, id],
                    )
                  }
                  className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                    active
                      ? 'bg-[var(--tg-header)] text-white'
                      : 'bg-[var(--tg-surface)] text-[var(--tg-ink)]'
                  }`}
                >
                  {getBusinessDirectionLabel(id, uk ? 'uk' : 'ru')}
                </button>
              );
            })}
            {directions
              .filter((id) => id.startsWith('custom:'))
              .map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDirections((prev) => prev.filter((item) => item !== id))}
                  className="rounded-full bg-[var(--tg-header)] px-3 py-1.5 text-[12px] font-semibold text-white"
                >
                  {getBusinessDirectionLabel(id, uk ? 'uk' : 'ru')} ×
                </button>
              ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={customDirection}
              onChange={(e) => setCustomDirection(e.target.value)}
              placeholder={uk ? 'Свій напрям' : 'Своё направление'}
              className="tg-field"
              maxLength={60}
            />
            <button
              type="button"
              className="shrink-0 rounded-full bg-[var(--tg-lime)] px-4 text-[13px] font-semibold text-[var(--tg-ink)]"
              onClick={() => {
                const next = toCustomDirection(customDirection);
                if (!next || directions.includes(next) || directions.length >= MAX_BUSINESS_DIRECTIONS) return;
                setDirections((prev) => [...prev, next]);
                setCustomDirection('');
              }}
            >
              {uk ? 'Додати' : 'Добавить'}
            </button>
          </div>
        </div>
        <label className="block">
          <span className="tg-field-label">{t.description}</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.description}
            required
            rows={5}
            className="tg-field"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <CitySearchField
            value={city}
            onChange={setCity}
            lang={lang}
            label={uk ? 'Місто' : 'Город'}
            required
          />
          <label className="block">
            <span className="tg-field-label">{uk ? 'Адреса' : 'Адрес'}</span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={uk ? 'Адреса' : 'Адрес'}
              className="tg-field"
            />
          </label>
        </div>
        <label className="block">
          <span className="tg-field-label">{uk ? 'Зона обслуговування' : 'Зона обслуживания'}</span>
          <select
            value={serviceArea}
            onChange={(e) => setServiceArea(e.target.value)}
            className="tg-field"
          >
            <option value="city_only">{uk ? 'Лише місто' : 'Только город'}</option>
            <option value="city_radius">{uk ? 'Місто + околиці' : 'Город + окрестности'}</option>
            <option value="all_germany">{uk ? 'Вся Німеччина' : 'Вся Германия'}</option>
          </select>
        </label>
        {serviceArea === 'city_radius' ? (
          <label className="block">
            <span className="tg-field-label">{uk ? 'Радіус, км' : 'Радиус, км'}</span>
            <input
              value={serviceRadiusKm}
              onChange={(e) => setServiceRadiusKm(e.target.value)}
              inputMode="numeric"
              placeholder="25"
              className="tg-field"
            />
          </label>
        ) : null}
      </section>
      </div>

      <section className="tg-section-card space-y-4">
        <div>
          <h2 className="tg-section-title">{uk ? 'Контакти' : 'Контакты'}</h2>
          <p className="tg-section-subtitle">
            {uk ? 'Як клієнти можуть з вами звʼязатися' : 'Как клиенты могут с вами связаться'}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="tg-field-label">Telegram</span>
            <input
              value={telegram}
              onChange={(e) => setTelegram(e.target.value)}
              placeholder="@username"
              className="tg-field"
            />
          </label>
          <label className="block">
            <span className="tg-field-label">{uk ? 'Телефон' : 'Телефон'}</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+49…"
              className="tg-field"
            />
          </label>
          <label className="block">
            <span className="tg-field-label">Instagram</span>
            <input
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@handle"
              className="tg-field"
            />
          </label>
          <label className="block">
            <span className="tg-field-label">{uk ? 'Сайт' : 'Сайт'}</span>
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://"
              className="tg-field"
            />
          </label>
        </div>
      </section>

      <section className="tg-section-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="tg-section-title">{uk ? 'Години роботи' : 'Часы работы'}</h2>
            <p className="tg-section-subtitle">
              {uk ? 'Показувати на публічній сторінці' : 'Показывать на публичной странице'}
            </p>
          </div>
          <label className="tg-check-row shrink-0 text-[12px] text-[var(--tg-muted)]">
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
                <div
                  key={key}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--tg-surface)]/70 px-3 py-2 text-[13px]"
                >
                  <span className="w-8 font-semibold text-[var(--tg-ink)]">{dayLabels[key]}</span>
                  <label className="tg-check-row text-[12px] text-[var(--tg-muted)]">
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
                    {uk ? 'Відкрито' : 'Открыто'}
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
                    className="tg-field !w-auto !rounded-xl !px-2.5 !py-1.5 !text-[12px]"
                  />
                  <span className="text-[var(--tg-muted)]">—</span>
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
                    className="tg-field !w-auto !rounded-xl !px-2.5 !py-1.5 !text-[12px]"
                  />
                </div>
              );
            })
          : null}
        <button
          type="button"
          className="text-[12px] font-medium text-[var(--tg-muted)] transition-colors hover:text-[var(--tg-ink)]"
          onClick={() => setHours(DEFAULT_WORKING_HOURS_EXPORT)}
        >
          {uk ? 'Скинути за замовчуванням' : 'Сбросить по умолчанию'}
        </button>
      </section>

      <section className="tg-section-card space-y-3">
        <div>
          <h2 className="tg-section-title">{uk ? 'Портфоліо' : 'Портфолио'}</h2>
          <p className="tg-section-subtitle">
            {uk ? 'До 12 робіт для вітрини' : 'До 12 работ для витрины'}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {portfolioKeep.map((item, idx) => (
            <div key={`${item.url}-${idx}`} className="flex gap-3 rounded-2xl bg-[var(--tg-surface)] p-2.5">
              <div className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt=""
                  className="h-[72px] w-[72px] rounded-2xl object-cover"
                />
                <button
                  type="button"
                  className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--tg-header)] text-white shadow-sm"
                  onClick={() => setPortfolioKeep((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove"
                >
                  <X size={12} />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <input
                  value={item.description || ''}
                  onChange={(e) =>
                    setPortfolioKeep((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, description: e.target.value.slice(0, 200) } : row,
                      ),
                    )
                  }
                  placeholder={uk ? 'Підпис' : 'Подпись'}
                  className="tg-field !py-2 !text-[13px]"
                />
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      setPortfolioKeep((prev) => {
                        const next = [...prev];
                        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                        return next;
                      })
                    }
                    className="text-[12px] font-semibold text-[var(--tg-olive)] disabled:opacity-40"
                  >
                    {uk ? 'Вище' : 'Выше'}
                  </button>
                  <button
                    type="button"
                    disabled={idx === portfolioKeep.length - 1}
                    onClick={() =>
                      setPortfolioKeep((prev) => {
                        const next = [...prev];
                        [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                        return next;
                      })
                    }
                    className="text-[12px] font-semibold text-[var(--tg-olive)] disabled:opacity-40"
                  >
                    {uk ? 'Нижче' : 'Ниже'}
                  </button>
                </div>
              </div>
            </div>
          ))}
          {portfolioFiles.map((file, idx) => (
            <div
              key={`new-${file.name}-${idx}`}
              className="flex h-[72px] w-[72px] items-center justify-center rounded-2xl bg-[var(--tg-lime-soft)] px-1 text-center text-[10px] font-medium text-[var(--tg-olive)] ring-1 ring-[var(--tg-border)]"
            >
              +{file.name.slice(0, 8)}
            </div>
          ))}
        </div>
        <label className="tg-media-drop cursor-pointer">
          <span className="text-[12px] font-semibold text-[var(--tg-ink)]">
            {uk ? 'Додати фото' : 'Добавить фото'}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => setPortfolioFiles(Array.from(e.target.files || []).slice(0, 12))}
          />
        </label>
      </section>

      {listings.length > 0 ? (
        <section className="tg-section-card space-y-3">
          <div>
            <h2 className="tg-section-title">{uk ? 'Вітрина оголошень' : 'Витрина объявлений'}</h2>
            <p className="tg-section-subtitle">
              {uk
                ? 'Що показувати на публічній сторінці бізнесу'
                : 'Что показывать на публичной странице бизнеса'}
            </p>
          </div>
          <label className="block">
            <span className="tg-field-label">{uk ? 'Режим' : 'Режим'}</span>
            <select
              value={listingMode}
              onChange={(e) => setListingMode(e.target.value as 'all' | 'manual')}
              className="tg-field"
            >
              <option value="all">{uk ? 'Усі оголошення' : 'Все объявления'}</option>
              <option value="manual">{uk ? 'Обрані вручну' : 'Выбранные вручную'}</option>
            </select>
          </label>
          {listingMode === 'manual' ? (
            <ul className="max-h-52 space-y-1.5 overflow-y-auto rounded-2xl bg-[var(--tg-surface)]/60 p-3">
              {listings.map((l) => (
                <li key={l.id}>
                  <label className="tg-check-row w-full rounded-xl px-2 py-1.5 hover:bg-white">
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
                    <span className="truncate text-[13px]">{l.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <button
        type="submit"
        disabled={loading || paying}
        className="w-full rounded-full border border-[var(--tg-border)] bg-white px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)] transition-colors hover:bg-[var(--tg-surface)] disabled:opacity-60"
      >
        {loading
          ? uk
            ? 'Зберігаємо…'
            : 'Сохраняем…'
          : uk
            ? isActive
              ? 'Зберегти зміни'
              : 'Зберегти чернетку'
            : isActive
              ? 'Сохранить изменения'
              : 'Сохранить черновик'}
      </button>

      <section
        id="tariff"
        className="tg-section-card space-y-3 bg-[linear-gradient(180deg,#fafbf8_0%,#fff_100%)]"
      >
        <div>
          <h2 className="tg-section-title">{uk ? 'Тариф' : 'Тариф'}</h2>
          <p className="tg-section-subtitle">
            {proStillPaid
              ? uk
                ? `Зараз Business Pro${endsLabel ? ` · до ${endsLabel}` : ''}`
                : `Сейчас Business Pro${endsLabel ? ` · до ${endsLabel}` : ''}`
              : isActive
                ? uk
                  ? 'Зараз безкоштовний Business'
                  : 'Сейчас бесплатный Business'
                : uk
                  ? 'Оберіть план, щоб опублікувати профіль'
                  : 'Выберите план, чтобы опубликовать профиль'}
          </p>
        </div>

        {proStillPaid ? (
          <>
            <div className="rounded-2xl border border-[var(--tg-border)] bg-white px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--tg-ink)]">
                    {uk ? 'Автопродовження Pro' : 'Автопродление Pro'}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[var(--tg-muted)]">
                    {autoRenew
                      ? uk
                        ? 'Після закінчення періоду Pro спробує продовжитися.'
                        : 'После окончания периода Pro попытается продлиться.'
                      : uk
                        ? 'Після закінчення періоду ви перейдете на безкоштовний Business.'
                        : 'После окончания периода вы перейдёте на бесплатный Business.'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoRenew}
                  disabled={loading || paying}
                  onClick={() => void setProAutoRenew(!autoRenew)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
                    autoRenew ? 'bg-[var(--tg-olive)]' : 'bg-[#cfcfcf]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                      autoRenew ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {autoRenew ? (
              <button
                type="button"
                disabled={loading || paying}
                onClick={() => void onSubscribe('business', 'direct')}
                className="w-full rounded-full border border-[var(--tg-border)] bg-white px-4 py-3.5 text-[13px] font-semibold text-[var(--tg-ink)] transition-colors hover:bg-[var(--tg-surface)] disabled:opacity-60"
              >
                {paying
                  ? uk
                    ? 'Зберігаємо…'
                    : 'Сохраняем…'
                  : uk
                    ? 'Перейти на безкоштовний Business'
                    : 'Перейти на бесплатный Business'}
              </button>
            ) : (
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[12px] leading-relaxed text-amber-950 ring-1 ring-amber-100">
                {uk
                  ? `Перехід на Business заплановано. Pro діє до ${endsLabel || 'кінця періоду'}.`
                  : `Переход на Business запланирован. Pro действует до ${endsLabel || 'конца периода'}.`}
              </p>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={loading || paying || (isActive && !isPro)}
                onClick={() => void onSubscribe('business', 'direct')}
                className={`flex-1 rounded-full border px-4 py-3.5 text-[13px] font-semibold transition-colors disabled:opacity-60 ${
                  isActive && !isPro
                    ? 'border-[var(--tg-olive)]/30 bg-[var(--tg-lime-soft)] text-[var(--tg-ink)]'
                    : 'border-[var(--tg-border)] bg-white text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]'
                }`}
              >
                {isActive && !isPro
                  ? uk
                    ? 'Поточний: Business'
                    : 'Текущий: Business'
                  : uk
                    ? 'Безкоштовний Business'
                    : 'Бесплатный Business'}
              </button>
              <button
                type="button"
                disabled={loading || paying}
                onClick={() => void onSubscribe('business_pro', 'direct')}
                className="tg-btn-lime flex-1 h-auto justify-center px-4 py-3.5 text-[13px] disabled:opacity-60"
              >
                <span className="text-[var(--tg-ink)]">
                  {paying
                    ? uk
                      ? 'Оплата…'
                      : 'Оплата…'
                    : uk
                      ? `Business Pro · ${proPrice.toFixed(2)} €`
                      : `Business Pro · ${proPrice.toFixed(2)} €`}
                </span>
              </button>
            </div>
            <button
              type="button"
              disabled={loading || paying}
              onClick={() => void onSubscribe('business_pro', 'balance')}
              className="w-full text-center text-[12px] font-medium text-[var(--tg-muted)] transition-colors hover:text-[var(--tg-ink)] disabled:opacity-60"
            >
              {uk ? 'Сплатити Pro з балансу' : 'Оплатить Pro с баланса'}
            </button>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--tg-border)] bg-white px-4 py-3.5">
                <p className="text-[12px] font-bold tracking-wide text-[var(--tg-ink)]">BUSINESS</p>
                <p className="mt-1 text-[12px] text-[var(--tg-muted)]">
                  {uk ? 'Безкоштовно' : 'Бесплатно'}
                </p>
                <ul className="mt-2 space-y-1 text-[12px] leading-snug text-[var(--tg-muted)]">
                  {(uk
                    ? [
                        'Повноцінний Business-профіль',
                        'Вітрина оголошень і портфоліо',
                        'Рейтинг, відгуки та пошук бізнесів',
                        'Базова статистика',
                        'Знижка 10% на просування',
                      ]
                    : [
                        'Полноценный Business-профиль',
                        'Витрина объявлений и портфолио',
                        'Рейтинг, отзывы и поиск бизнесов',
                        'Базовая статистика',
                        'Скидка 10% на продвижение',
                      ]
                  ).map((line) => (
                    <li key={line}>• {line}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-[var(--tg-olive)]/25 bg-[var(--tg-lime-soft)] px-4 py-3.5">
                <p className="text-[12px] font-bold tracking-wide text-[var(--tg-ink)]">BUSINESS PRO</p>
                <p className="mt-1 text-[12px] text-[var(--tg-muted)]">
                  {proPrice.toFixed(2)} € / {uk ? 'місяць' : 'месяц'}
                </p>
                <ul className="mt-2 space-y-1 text-[12px] leading-snug text-[var(--tg-muted)]">
                  {(uk
                    ? [
                        'Усе з тарифу Business',
                        'Розширена PRO-аналітика',
                        '5 Highlight на місяць',
                        '2 TOP на місяць',
                        'Знижка 20% на просування',
                      ]
                    : [
                        'Всё из тарифа Business',
                        'Расширенная PRO-аналитика',
                        '5 Highlight в месяц',
                        '2 TOP в месяц',
                        'Скидка 20% на продвижение',
                      ]
                  ).map((line) => (
                    <li key={line}>• {line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
      </section>

      <p className="text-center text-[13px] text-[var(--tg-muted)]">
        <a
          href={withLang('/profile', lang)}
          className="font-medium text-[var(--tg-olive)] underline-offset-2 hover:underline"
        >
          {uk ? 'До профілю' : 'К профилю'}
        </a>
      </p>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--tg-border)] bg-white/95 py-3 backdrop-blur-md safe-bottom">
        <div className="tg-container flex gap-2">
          <a
            href={withLang('/profile', lang)}
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-[var(--tg-border)] text-sm font-semibold text-[var(--tg-ink)]"
          >
            {uk ? 'Скасувати' : 'Отмена'}
          </a>
          <button
            type="submit"
            disabled={loading || paying}
            className="tg-btn-lime h-12 flex-1 justify-center text-sm disabled:opacity-50"
          >
            {loading
              ? uk
                ? 'Зберігаємо…'
                : 'Сохраняем…'
              : uk
                ? isActive
                  ? 'Зберегти'
                  : 'Зберегти чернетку'
                : isActive
                  ? 'Сохранить'
                  : 'Сохранить черновик'}
          </button>
        </div>
      </div>
    </form>
  );
}
