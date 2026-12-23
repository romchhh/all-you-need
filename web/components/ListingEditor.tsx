'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ListingPhotoGrid, type PhotoItem } from '@/components/ListingPhotoGrid';
import { JOB_SUBCATEGORIES, WEB_CATEGORIES } from '@/lib/categories';
import { findMenuCategory } from '@/lib/category-menu';
import { formatSubcategoryLabel } from '@/lib/listing-labels';
import { CitySearchField } from '@/components/CitySearchField';
import {
  compressImageOnClient,
  fileToDataUrl,
  LISTING_DESCRIPTION_MAX,
  LISTING_MAX_PHOTOS,
  LISTING_TITLE_MAX,
} from '@/lib/image-client';
import {
  deleteListingDraft,
  filesFromListingDraft,
  listingDraftHasContent,
  listListingDrafts,
  newListingDraftId,
  saveListingDraft,
  type ListingDraft,
} from '@/lib/listing-drafts';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';
import { listingHref } from '@/lib/urls';
import { PACKAGE_PRICES, type PackageType } from '@/lib/payments/paymentConstants';

type Initial = {
  id?: number;
  title?: string;
  description?: string;
  price?: string;
  currency?: string;
  isFree?: boolean;
  category?: string;
  subcategory?: string | null;
  location?: string;
  condition?: string;
  autoRenew?: boolean;
  profileType?: string;
  images?: string[];
  status?: string;
};

let photoId = 0;
function nextPhotoId(prefix: string) {
  photoId += 1;
  return `${prefix}-${photoId}`;
}

export function ListingEditor({
  t,
  lang,
  initial,
  ownerKey,
  draftId: initialDraftId,
  canUseBusiness = false,
  defaultCity,
}: {
  t: WebLocale;
  lang: string;
  initial?: Initial;
  ownerKey: string;
  draftId?: string;
  canUseBusiness?: boolean;
  defaultCity?: string;
}) {
  const router = useRouter();
  const isEdit = !!initial?.id;
  const [draftId, setDraftId] = useState(initialDraftId || (!isEdit ? newListingDraftId() : ''));
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [price, setPrice] = useState(initial?.price || '');
  const [currency, setCurrency] = useState(initial?.currency || 'EUR');
  const [isFree, setIsFree] = useState(!!initial?.isFree);
  const [isNegotiable, setIsNegotiable] = useState(
    /договор|договір|negotiable|по договор/i.test(initial?.price || ''),
  );
  const [category, setCategory] = useState(initial?.category || 'home');
  const [subcategory, setSubcategory] = useState(initial?.subcategory || '');
  const [location, setLocation] = useState(initial?.location || defaultCity || 'Berlin');
  const [condition, setCondition] = useState(initial?.condition || 'good');
  const [autoRenew, setAutoRenew] = useState(!!initial?.autoRenew);
  const [profileType, setProfileType] = useState(initial?.profileType || 'personal');
  const [listingStatus, setListingStatus] = useState(
    initial?.status || 'pending_moderation',
  );
  const [photos, setPhotos] = useState<PhotoItem[]>(() =>
    (initial?.images || []).map((url, i) => ({
      id: nextPhotoId(`ex-${i}`),
      preview: url,
      existingUrl: url,
    })),
  );
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [buyingPackage, setBuyingPackage] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const hydratedDraft = useRef(false);

  const uk = lang === 'uk';

  // Resume draft once
  useEffect(() => {
    if (isEdit || hydratedDraft.current || !ownerKey) return;
    hydratedDraft.current = true;
    void (async () => {
      const drafts = await listListingDrafts(ownerKey);
      const draft = initialDraftId ? drafts.find((d) => d.id === initialDraftId) : null;
      if (!draft) return;
      setDraftId(draft.id);
      setTitle(draft.title);
      setDescription(draft.description);
      setPrice(draft.price);
      setCurrency(draft.currency);
      setIsFree(draft.isFree);
      setIsNegotiable(!!draft.isNegotiable);
      setCategory(draft.category || 'home');
      setSubcategory(draft.subcategory || '');
      setLocation(draft.location || 'Berlin');
      setCondition(draft.condition || 'good');
      setAutoRenew(draft.autoRenew);
      setProfileType(draft.profileType);
      const { previews } = filesFromListingDraft(draft);
      setPhotos(
        previews.map((preview, i) => ({
          id: nextPhotoId(`draft-${i}`),
          preview,
          file: undefined,
        })),
      );
      setInfo(uk ? 'Відновлено чернетку' : 'Черновик восстановлен');
    })();
  }, [isEdit, ownerKey, initialDraftId, initial?.title, uk]);

  const buildDraftPayload = useCallback(async (): Promise<ListingDraft | null> => {
    if (!draftId || isEdit) return null;
    const images = [];
    for (const photo of photos.slice(0, LISTING_MAX_PHOTOS)) {
      if (photo.preview.startsWith('data:')) {
        images.push({
          name: photo.file?.name || `photo-${images.length + 1}.jpg`,
          type: 'image/jpeg',
          dataUrl: photo.preview,
        });
      }
    }
    return {
      id: draftId,
      updatedAt: Date.now(),
      title,
      description,
      price,
      currency: (currency as 'EUR' | 'USD' | 'UAH') || 'EUR',
      isFree,
      isNegotiable,
      category,
      subcategory,
      location,
      condition,
      autoRenew,
      profileType: profileType === 'business' ? 'business' : 'personal',
      images,
    };
  }, [
    draftId,
    isEdit,
    photos,
    title,
    description,
    price,
    currency,
    isFree,
    isNegotiable,
    category,
    subcategory,
    location,
    condition,
    autoRenew,
    profileType,
  ]);

  // Autosave draft
  useEffect(() => {
    if (isEdit || !ownerKey || !draftId) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        const draft = await buildDraftPayload();
        if (!draft) return;
        if (!listingDraftHasContent(draft)) {
          await deleteListingDraft(ownerKey, draftId);
          setDraftSavedAt(null);
          return;
        }
        await saveListingDraft(ownerKey, draft);
        setDraftSavedAt(Date.now());
      })();
    }, 400);
    return () => window.clearTimeout(timer);
  }, [buildDraftPayload, draftId, isEdit, ownerKey]);

  useEffect(() => {
    if (isEdit || !ownerKey || !draftId) return;
    const flush = () => {
      void (async () => {
        const draft = await buildDraftPayload();
        if (!draft || !listingDraftHasContent(draft)) return;
        await saveListingDraft(ownerKey, draft);
      })();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    return () => window.removeEventListener('pagehide', flush);
  }, [buildDraftPayload, draftId, isEdit, ownerKey]);

  async function addPhotos(fileList: FileList | null) {
    if (!fileList?.length) return;
    const slots = LISTING_MAX_PHOTOS - photos.length;
    const files = Array.from(fileList).slice(0, slots);
    const next: PhotoItem[] = [];
    for (const file of files) {
      try {
        const compressed = await compressImageOnClient(file);
        const dataUrl = await fileToDataUrl(compressed);
        next.push({
          id: nextPhotoId('new'),
          preview: dataUrl,
          file: compressed,
        });
      } catch {
        /* skip broken */
      }
    }
    if (next.length) setPhotos((prev) => [...prev, ...next].slice(0, LISTING_MAX_PHOTOS));
  }

  function movePhoto(from: number, to: number) {
    if (from === to) return;
    setPhotos((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  }

  const canSubmit = useMemo(() => {
    if (title.trim().length < 3) return false;
    if (description.trim().length < 10) return false;
    if (!location.trim() || !category) return false;
    if (!isFree && !isNegotiable && !price.trim()) return false;
    if (photos.length === 0 && category !== 'services_work') return false;
    return true;
  }, [title, description, location, category, isFree, isNegotiable, price, photos.length]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!canSubmit) {
      setError(uk ? 'Заповніть обовʼязкові поля та додайте фото' : 'Заполните обязательные поля и добавьте фото');
      return;
    }
    setLoading(true);
    try {
      const images = photos.map((p) => p.existingUrl || p.preview);
      const payload = {
        title: title.trim().slice(0, LISTING_TITLE_MAX),
        description: description.trim().slice(0, LISTING_DESCRIPTION_MAX),
        currency,
        isFree,
        isNegotiable: !isFree && isNegotiable,
        price: isNegotiable ? 'Договір' : price,
        category,
        subcategory: subcategory || null,
        location,
        condition,
        autoRenew,
        profileType: canUseBusiness && profileType === 'business' ? 'business' : 'personal',
        images,
        ...(isEdit && (listingStatus === 'sold' || listingStatus === 'deactivated')
          ? { status: listingStatus }
          : {}),
      };
      const res = await fetch(isEdit ? `/api/listings/${initial!.id}` : '/api/listings', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsPackage) {
          setShowPackageModal(true);
          setError(
            uk
              ? 'Немає пакетів оголошень — оберіть пакет нижче.'
              : 'Нет пакетов объявлений — выберите пакет ниже.',
          );
          return;
        }
        setError(data.error || t.authError);
        return;
      }
      if (!isEdit && draftId) await deleteListingDraft(ownerKey, draftId);
      if (!isEdit && data.id) {
        router.push(withLang(listingHref(Number(data.id), String(data.title || title)), lang));
      } else {
        router.push(withLang('/profile', lang));
      }
      router.refresh();
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl pb-28">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href={withLang('/sell', lang)}
            className="text-[13px] font-medium text-[var(--tg-muted)] transition-colors hover:text-[var(--tg-ink)]"
          >
            ← {uk ? 'До розміщення' : 'К размещению'}
          </Link>
          <h1 className="mt-2 text-[28px] font-bold tracking-tight text-[var(--tg-ink)] text-balance sm:text-[34px]">
            {isEdit ? t.editListing : t.createListing}
          </h1>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[var(--tg-muted)]">
            {t.draftHint}
          </p>
        </div>
        {!isEdit ? (
          <span
            className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold ${
              draftSavedAt
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100'
                : 'bg-[var(--tg-lime-soft)] text-[var(--tg-olive)]'
            }`}
          >
            {draftSavedAt
              ? uk
                ? 'Чернетку збережено'
                : 'Черновик сохранён'
              : uk
                ? 'Автозбереження'
                : 'Автосохранение'}
          </span>
        ) : null}
      </div>

      {error ? (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-600">
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] leading-relaxed text-emerald-700">
          {info}
        </p>
      ) : null}

      <section className="tg-section-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="tg-section-title">{uk ? '1. Фото' : '1. Фото'}</h2>
            <p className="tg-section-subtitle">
              {uk
                ? 'Перше фото — обкладинка. Перетягніть, щоб змінити порядок.'
                : 'Первое фото — обложка. Перетащите, чтобы изменить порядок.'}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <ListingPhotoGrid
            items={photos}
            onAdd={addPhotos}
            onRemove={(index) => setPhotos((prev) => prev.filter((_, i) => i !== index))}
            onMove={movePhoto}
            coverLabel={uk ? 'Обкладинка' : 'Обложка'}
            addLabel={uk ? 'Додати' : 'Добавить'}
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

      <section className="tg-section-card mt-4">
        <h2 className="tg-section-title">{uk ? '2. Основне' : '2. Основное'}</h2>
        <p className="tg-section-subtitle">
          {uk ? 'Назва, опис і категорія для каталогу' : 'Название, описание и категория для каталога'}
        </p>
        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="tg-field-label">{uk ? 'Назва' : 'Название'}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, LISTING_TITLE_MAX))}
              placeholder={uk ? 'Наприклад: iPhone 13 128GB' : 'Например: iPhone 13 128GB'}
              required
              className="tg-field"
            />
            <span className="tg-field-counter">
              {title.length}/{LISTING_TITLE_MAX}
            </span>
          </label>

          <label className="block">
            <span className="tg-field-label">{t.description}</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, LISTING_DESCRIPTION_MAX))}
              placeholder={
                uk
                  ? 'Стан, комплектація, причина продажу…'
                  : 'Состояние, комплектация, причина продажи…'
              }
              required
              rows={5}
              className="tg-field"
            />
            <span className="tg-field-counter">
              {description.length}/{LISTING_DESCRIPTION_MAX}
            </span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="tg-field-label">{uk ? 'Категорія' : 'Категория'}</span>
              <select
                value={
                  category === 'services_work' &&
                  JOB_SUBCATEGORIES.includes(subcategory as (typeof JOB_SUBCATEGORIES)[number])
                    ? 'jobs'
                    : category === 'services_work'
                      ? 'services'
                      : WEB_CATEGORIES.find((c) => c.dbIds.includes(category))?.id || category
                }
                onChange={(e) => {
                  const navId = e.target.value;
                  const found = WEB_CATEGORIES.find((c) => c.id === navId);
                  if (!found) return;
                  setCategory(found.dbIds[0]);
                  if (navId === 'jobs') {
                    setSubcategory(subcategory && JOB_SUBCATEGORIES.includes(subcategory as (typeof JOB_SUBCATEGORIES)[number]) ? subcategory : 'vacancies');
                  } else if (navId === 'services') {
                    setSubcategory(
                      subcategory && !JOB_SUBCATEGORIES.includes(subcategory as (typeof JOB_SUBCATEGORIES)[number])
                        ? subcategory
                        : '',
                    );
                  } else {
                    setSubcategory('');
                  }
                }}
                className="tg-field"
              >
                {WEB_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t.categories[c.localeKey]}
                  </option>
                ))}
              </select>
            </label>
            <CitySearchField
              value={location}
              onChange={setLocation}
              lang={lang}
              label={uk ? 'Місто' : 'Город'}
              required
            />
          </div>

          {(() => {
            const navId =
              category === 'services_work' &&
              JOB_SUBCATEGORIES.includes(subcategory as (typeof JOB_SUBCATEGORIES)[number])
                ? 'jobs'
                : category === 'services_work'
                  ? 'services'
                  : WEB_CATEGORIES.find((c) => c.dbIds.includes(category))?.id || category;
            const menu = findMenuCategory(navId);
            if (!menu?.subs?.length) return null;
            return (
              <label className="mt-4 block">
                <span className="tg-field-label">{t.subcategory}</span>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="tg-field"
                >
                  <option value="">{uk ? 'Не вказано' : 'Не указано'}</option>
                  {menu.subs.map((item) => (
                    <option key={item.id} value={item.id}>
                      {formatSubcategoryLabel(item.id, lang === 'uk' ? 'uk' : 'ru') || item.id}
                    </option>
                  ))}
                </select>
              </label>
            );
          })()}
        </div>
      </section>

      <section className="tg-section-card mt-4">
        <h2 className="tg-section-title">{uk ? '3. Ціна та деталі' : '3. Цена и детали'}</h2>
        <p className="tg-section-subtitle">
          {uk ? 'Ціна, стан і тип продавця' : 'Цена, состояние и тип продавца'}
        </p>
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--tg-surface)] px-4 py-3.5">
            <label className="tg-check-row">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => {
                  setIsFree(e.target.checked);
                  if (e.target.checked) setIsNegotiable(false);
                }}
              />
              {uk ? 'Віддам безкоштовно' : 'Отдам бесплатно'}
            </label>
            <label className="tg-check-row">
              <input
                type="checkbox"
                checked={isNegotiable}
                onChange={(e) => {
                  setIsNegotiable(e.target.checked);
                  if (e.target.checked) setIsFree(false);
                }}
              />
              {uk ? 'Договірна ціна' : 'Договорная цена'}
            </label>
          </div>

          {!isFree && !isNegotiable ? (
            <div className="grid gap-4 sm:grid-cols-[1fr_128px]">
              <label className="block">
                <span className="tg-field-label">{uk ? 'Ціна' : 'Цена'}</span>
                <input
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                  inputMode="decimal"
                  className="tg-field"
                />
              </label>
              <label className="block">
                <span className="tg-field-label">{uk ? 'Валюта' : 'Валюта'}</span>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="tg-field"
                >
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                  <option value="UAH">UAH</option>
                </select>
              </label>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="tg-field-label">{uk ? 'Стан' : 'Состояние'}</span>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="tg-field"
              >
                <option value="new">{uk ? 'Нове' : 'Новое'}</option>
                <option value="like_new">{uk ? 'Як нове' : 'Как новое'}</option>
                <option value="good">{uk ? 'Добрий стан' : 'Хорошее'}</option>
                <option value="fair">{uk ? 'Задовільний' : 'Удовлетворительное'}</option>
              </select>
            </label>
            <label className="block">
              <span className="tg-field-label">{uk ? 'Тип продавця' : 'Тип продавца'}</span>
              <select
                value={canUseBusiness ? profileType : 'personal'}
                onChange={(e) => setProfileType(e.target.value)}
                className="tg-field"
                disabled={!canUseBusiness}
              >
                <option value="personal">{uk ? 'Особисте' : 'Личное'}</option>
                {canUseBusiness ? (
                  <option value="business">{uk ? 'Бізнес' : 'Бизнес'}</option>
                ) : null}
              </select>
            </label>
          </div>

          <label className="tg-check-row text-[var(--tg-muted)]">
            <input
              type="checkbox"
              checked={autoRenew}
              onChange={(e) => setAutoRenew(e.target.checked)}
            />
            {uk ? 'Автопродовження (+30 днів)' : 'Автопродление (+30 дней)'}
          </label>
        </div>
      </section>

      {isEdit ? (
        <section className="tg-section-card mt-4">
          <h2 className="tg-section-title">
            {uk ? '4. Статус оголошення' : '4. Статус объявления'}
          </h2>
          <p className="tg-section-subtitle">
            {uk
              ? 'Щоб знову опублікувати зняте або продане оголошення, скористайтесь «Відновити» в кабінеті. Зміни в тексті чи фото знову відправлять оголошення на модерацію.'
              : 'Чтобы снова опубликовать снятое или проданное объявление, используйте «Возобновить» в кабинете. Изменения текста или фото снова отправят объявление на модерацию.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {(
              [
                { id: 'sold', label: uk ? 'Продано' : 'Продано' },
                { id: 'deactivated', label: uk ? 'Зняте' : 'Снято' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setListingStatus(opt.id)}
                className={`rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${
                  listingStatus === opt.id
                    ? 'bg-[var(--tg-header)] text-white'
                    : 'border border-[var(--tg-border)] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={async () => {
              if (!initial?.id) return;
              const ok = window.confirm(
                uk ? 'Видалити оголошення назавжди?' : 'Удалить объявление навсегда?',
              );
              if (!ok) return;
              setDeleting(true);
              setError('');
              try {
                const res = await fetch(`/api/listings/${initial.id}`, { method: 'DELETE' });
                if (!res.ok) {
                  const data = await res.json().catch(() => ({}));
                  setError(data.error || t.authError);
                  return;
                }
                router.push(withLang('/profile', lang));
                router.refresh();
              } catch {
                setError(t.authError);
              } finally {
                setDeleting(false);
              }
            }}
            className="mt-4 inline-flex rounded-full border border-red-200 px-4 py-2 text-[13px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            {deleting
              ? uk
                ? 'Видаляємо…'
                : 'Удаляем…'
              : uk
                ? 'Видалити оголошення'
                : 'Удалить объявление'}
          </button>
        </section>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--tg-border)] bg-white/95 px-[var(--tg-gutter)] py-3.5 backdrop-blur-md safe-bottom">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <p className="hidden text-[12px] leading-snug text-[var(--tg-muted)] sm:block">
            {canSubmit
              ? uk
                ? 'Готово до публікації'
                : 'Готово к публикации'
              : uk
                ? 'Заповніть обовʼязкові поля'
                : 'Заполните обязательные поля'}
          </p>
          <button
            type="submit"
            disabled={loading || !canSubmit}
            className="tg-btn-lime ml-auto h-12 w-full justify-center px-7 text-[14px] disabled:opacity-50 sm:w-auto sm:min-w-[210px]"
          >
            <span className="text-[var(--tg-ink)]">
              {loading
                ? uk
                  ? 'Публікуємо…'
                  : 'Публикуем…'
                : isEdit
                  ? t.save
                  : t.publish}
            </span>
          </button>
        </div>
      </div>

      {showPackageModal ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_24px_60px_rgba(30,32,29,0.22)]">
            <h3 className="text-[20px] font-bold tracking-tight text-[var(--tg-ink)]">
              {uk ? 'Пакет оголошень' : 'Пакет объявлений'}
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--tg-muted)]">
              {uk
                ? 'Безкоштовне оголошення вже використано. Купіть пакет і спробуйте знову.'
                : 'Бесплатное объявление уже использовано. Купите пакет и попробуйте снова.'}
            </p>
            <div className="mt-5 grid gap-2.5">
              {(Object.keys(PACKAGE_PRICES) as PackageType[]).map((key) => {
                const pkg = PACKAGE_PRICES[key];
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={buyingPackage}
                    onClick={() => {
                      void (async () => {
                        setBuyingPackage(true);
                        setError('');
                        try {
                          const res = await fetch('/api/listings/packages', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              packageType: key,
                              paymentMethod: 'direct',
                              lang: uk ? 'uk' : 'ru',
                            }),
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
                          setShowPackageModal(false);
                          setInfo(
                            uk
                              ? 'Пакет додано — натисніть «Опублікувати» ще раз'
                              : 'Пакет добавлен — нажмите «Опубликовать» ещё раз',
                          );
                        } catch {
                          setError(t.authError);
                        } finally {
                          setBuyingPackage(false);
                        }
                      })();
                    }}
                    className="flex items-center justify-between rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)]/50 px-4 py-3.5 text-left text-[13px] font-semibold transition-colors hover:border-[var(--tg-olive)]/35 hover:bg-white disabled:opacity-50"
                  >
                    <span>
                      {pkg.count} {uk ? 'оголошень' : 'объявлений'}
                    </span>
                    <span className="tabular-nums text-[var(--tg-olive)]">€{pkg.price}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="mt-5 w-full text-center text-[13px] font-medium text-[var(--tg-muted)] transition-colors hover:text-[var(--tg-ink)]"
              onClick={() => setShowPackageModal(false)}
            >
              {uk ? 'Закрити' : 'Закрыть'}
            </button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
