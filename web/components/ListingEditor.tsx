'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Briefcase, Check, ChevronDown, Info, User } from 'lucide-react';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { ListingPhotoGrid, type PhotoItem } from '@/components/ListingPhotoGrid';
import { JOB_SUBCATEGORIES, WEB_CATEGORIES } from '@/lib/categories';
import { findMenuCategory } from '@/lib/category-menu';
import { formatSubcategoryLabel } from '@/lib/listing-labels';
import { CitySearchField } from '@/components/CitySearchField';
import {
  fileToDataUrl,
  LISTING_DESCRIPTION_MAX,
  LISTING_MAX_PHOTOS,
  LISTING_TITLE_MAX,
  prepareListingPhotos,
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

function navIdFor(category: string, subcategory: string) {
  if (category === 'services_work' && JOB_SUBCATEGORIES.includes(subcategory as (typeof JOB_SUBCATEGORIES)[number])) {
    return 'jobs';
  }
  if (category === 'services_work') return 'services';
  return WEB_CATEGORIES.find((c) => c.dbIds.includes(category))?.id || category;
}

function CheckBox({ on }: { on: boolean }) {
  return (
    <div
      className={`flex h-5 w-5 items-center justify-center rounded border-2 ${
        on ? 'border-[var(--tg-olive)] bg-[var(--tg-olive)]' : 'border-[var(--tg-border)]'
      }`}
    >
      {on ? <Check size={12} className="text-white" strokeWidth={3} /> : null}
    </div>
  );
}

export function ListingEditor({
  t,
  lang,
  initial,
  ownerKey,
  draftId: initialDraftId,
  canUseBusiness = false,
  defaultCity,
  hasPersonalContact = true,
  hasBusinessContact = true,
}: {
  t: WebLocale;
  lang: string;
  initial?: Initial;
  ownerKey: string;
  draftId?: string;
  canUseBusiness?: boolean;
  defaultCity?: string;
  hasPersonalContact?: boolean;
  hasBusinessContact?: boolean;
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
  const [category, setCategory] = useState(initial?.category || '');
  const [subcategory, setSubcategory] = useState(initial?.subcategory || '');
  const [location, setLocation] = useState(initial?.location || defaultCity || '');
  const [condition, setCondition] = useState(initial?.condition || 'good');
  const [autoRenew, setAutoRenew] = useState(!!initial?.autoRenew);
  const [profileType, setProfileType] = useState(
    canUseBusiness && initial?.profileType === 'business' ? 'business' : initial?.profileType || 'personal',
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [listingStatus, setListingStatus] = useState(initial?.status || 'pending_moderation');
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
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [buyingPackage, setBuyingPackage] = useState(false);
  const [packagePayMethod, setPackagePayMethod] = useState<'balance' | 'direct'>('balance');
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [conditionOpen, setConditionOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const hydratedDraft = useRef(false);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  const uk = lang === 'uk';
  const selectedNavId = navIdFor(category, subcategory);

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
      setCategory(draft.category || '');
      setSubcategory(draft.subcategory || '');
      setLocation(draft.location || defaultCity || '');
      setCondition(draft.condition || 'good');
      setAutoRenew(draft.autoRenew);
      setProfileType(canUseBusiness && draft.profileType === 'business' ? 'business' : 'personal');
      const { previews, files } = filesFromListingDraft(draft);
      setPhotos(
        previews.map((preview, i) => ({
          id: nextPhotoId(`draft-${i}`),
          preview,
          file: files[i],
        })),
      );
      setInfo(uk ? 'Відновлено чернетку' : 'Черновик восстановлен');
    })();
  }, [defaultCity, isEdit, ownerKey, initialDraftId, uk]);

  const buildDraftPayload = useCallback(async (): Promise<ListingDraft | null> => {
    if (!draftId || isEdit) return null;
    const images = [];
    for (const photo of photos.slice(0, LISTING_MAX_PHOTOS)) {
      let dataUrl = photo.preview.startsWith('data:') ? photo.preview : '';
      if (!dataUrl && photo.file) dataUrl = await fileToDataUrl(photo.file);
      if (!dataUrl.startsWith('data:')) continue;
      images.push({
        name: photo.file?.name || `photo-${images.length + 1}.jpg`,
        type: 'image/jpeg',
        dataUrl,
      });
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
    }, 700);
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

  async function addPhotos(files: File[]) {
    if (!files.length) return;
    const slots = LISTING_MAX_PHOTOS - photosRef.current.length;
    if (slots <= 0) {
      setError(uk ? 'Можна додати до 10 фото' : 'Можно добавить до 10 фото');
      return;
    }
    setAddingPhotos(true);
    setError('');
    try {
      const prepared = await prepareListingPhotos(files, slots);
      if (!prepared.length) {
        setError(uk ? 'Не вдалося додати ці файли' : 'Не удалось добавить эти файлы');
        return;
      }
      setPhotos((prev) =>
        [
          ...prev,
          ...prepared.map((item) => ({
            id: nextPhotoId('new'),
            preview: item.preview,
            file: item.file,
          })),
        ].slice(0, LISTING_MAX_PHOTOS),
      );
    } finally {
      setAddingPhotos(false);
    }
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      const item = prev[index];
      if (item?.preview.startsWith('blob:')) URL.revokeObjectURL(item.preview);
      return prev.filter((_, i) => i !== index);
    });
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

  const missingHint = useMemo(() => {
    const missing: string[] = [];
    if (title.trim().length < 3) missing.push(uk ? 'назву' : 'название');
    if (description.trim().length < 10) missing.push(uk ? 'опис' : 'описание');
    if (!category) missing.push(uk ? 'розділ' : 'раздел');
    if (!location.trim()) missing.push(uk ? 'місто' : 'город');
    if (!isFree && !isNegotiable && !price.trim()) missing.push(uk ? 'ціну' : 'цену');
    if (photos.length === 0 && category !== 'services_work') missing.push(uk ? 'фото' : 'фото');
    if (profileType === 'business' && canUseBusiness ? !hasBusinessContact : !hasPersonalContact) {
      missing.push(uk ? 'контакт у профілі' : 'контакт в профиле');
    }
    if (!missing.length) return '';
    return uk ? `Ще потрібно: ${missing.join(', ')}.` : `Ещё нужно: ${missing.join(', ')}.`;
  }, [title, description, location, category, isFree, isNegotiable, price, photos.length, profileType, canUseBusiness, hasBusinessContact, hasPersonalContact, uk]);

  const canSubmit = !missingHint;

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
      const form = new FormData();
      form.append('title', title.trim().slice(0, LISTING_TITLE_MAX));
      form.append('description', description.trim().slice(0, LISTING_DESCRIPTION_MAX));
      form.append('currency', currency);
      form.append('isFree', isFree ? 'true' : 'false');
      form.append('isNegotiable', !isFree && isNegotiable ? 'true' : 'false');
      form.append('price', isNegotiable ? 'Договір' : price);
      form.append('category', category);
      form.append('subcategory', subcategory || '');
      form.append('location', location);
      form.append('condition', condition);
      form.append('autoRenew', autoRenew ? 'true' : 'false');
      form.append('profileType', canUseBusiness && profileType === 'business' ? 'business' : 'personal');
      form.append('imageCount', String(photos.length));
      if (isEdit && (listingStatus === 'sold' || listingStatus === 'deactivated')) {
        form.append('status', listingStatus);
      }
      for (const photo of photos) {
        if (photo.file) {
          form.append('image', photo.file, photo.file.name || 'photo.jpg');
        } else if (photo.existingUrl) {
          form.append('image', photo.existingUrl);
        } else if (photo.preview.startsWith('data:') || photo.preview.startsWith('/')) {
          form.append('image', photo.preview);
        }
      }

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 45000);
      const res = await fetch(isEdit ? `/api/listings/${initial!.id}` : '/api/listings', {
        method: isEdit ? 'PUT' : 'POST',
        body: form,
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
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
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === 'AbortError'
          ? uk
            ? 'Публікація зайняла занадто багато часу. Спробуйте ще раз.'
            : 'Публикация заняла слишком много времени. Попробуйте ещё раз.'
          : t.authError,
      );
    } finally {
      setLoading(false);
    }
  }

  const conditions = [
    { value: 'new', label: uk ? 'Нове' : 'Новое' },
    { value: 'like_new', label: uk ? 'Як нове' : 'Как новое' },
    { value: 'good', label: uk ? 'Добрий стан' : 'Хорошее' },
    { value: 'fair', label: uk ? 'Задовільний' : 'Удовлетворительное' },
  ];
  const selectedCondition = conditions.find((c) => c.value === condition) || conditions[2];
  const menu = findMenuCategory(selectedNavId);
  const chipIdle = 'tg-chip';
  const chipOn = 'tg-chip tg-chip-on';

  useEffect(() => {
    if (!showPackageModal) return;
    void fetch('/api/listings/packages')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance);
      })
      .catch(() => undefined);
  }, [showPackageModal]);

  return (
    <form onSubmit={onSubmit} className="pb-44">
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <Link
            href={withLang(isEdit ? '/profile' : '/sell', lang)}
            className="text-[13px] font-medium text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
          >
            ← {uk ? 'Назад' : 'Назад'}
          </Link>
          <h1 className="tg-page-title mt-3">
            {isEdit ? t.editListing : t.createListing}
          </h1>
          <p className="tg-page-lead">{t.draftHint}</p>
        </div>
        {!isEdit ? (
          <span className="rounded-full bg-[var(--tg-lime-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--tg-olive)]">
            {draftSavedAt
              ? uk
                ? 'Чернетка'
                : 'Черновик'
              : uk
                ? 'Автозбереження'
                : 'Автосохранение'}
          </span>
        ) : null}
      </div>

      {isEdit && initial?.profileType === 'business' && !canUseBusiness ? (
        <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-950">
          {uk
            ? 'Бізнес-профіль зараз прихований. Після збереження оголошення стане особистим.'
            : 'Бизнес-профиль сейчас скрыт. После сохранения объявление станет личным.'}
        </p>
      ) : null}
      {!(profileType === 'business' && canUseBusiness ? hasBusinessContact : hasPersonalContact) ? (
        <p className="mb-4 rounded-2xl border border-[var(--tg-olive)]/20 bg-[var(--tg-lime-soft)] px-4 py-3 text-[13px] leading-relaxed text-[var(--tg-ink)]">
          {uk
            ? 'Щоб опублікувати оголошення, додайте телефон або Telegram у профілі.'
            : 'Чтобы опубликовать объявление, добавьте телефон или Telegram в профиле.'}{' '}
          <Link href={withLang('/profile/edit', lang)} className="font-semibold text-[var(--tg-olive)] underline">
            {uk ? 'Редагувати профіль' : 'Редактировать профиль'}
          </Link>
        </p>
      ) : null}
      {error ? (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-600">{error}</p>
      ) : null}
      {info ? (
        <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] leading-relaxed text-emerald-700">{info}</p>
      ) : null}

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:gap-y-4">
        {canUseBusiness ? (
          <div className="order-1 rounded-[22px] border border-[var(--tg-border)] bg-white p-4 lg:col-span-2 lg:order-none">
            <h3 className="text-[15px] font-bold tracking-tight text-[var(--tg-ink)]">
              {uk ? 'Опублікувати як' : 'Опубликовать как'}
            </h3>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--tg-muted)]">
              {uk
                ? 'Особисте оголошення піде від вашого імені. Бізнес — від вітрини компанії.'
                : 'Личное объявление пойдёт от вашего имени. Бизнес — от витрины компании.'}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={profileType !== 'business'}
                className={`flex min-h-[4.5rem] flex-col items-start justify-center rounded-[18px] px-3 py-3 text-left ${
                  profileType !== 'business'
                    ? 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
                    : 'bg-[var(--tg-surface)] text-[var(--tg-muted)]'
                }`}
                onClick={() => setProfileType('personal')}
              >
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
                  <User size={14} />
                  {uk ? 'Особисте' : 'Личное'}
                </span>
                <span className="mt-1 text-[11px] font-medium opacity-70">
                  {uk ? 'Профіль продавця' : 'Профиль продавца'}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={profileType === 'business'}
                className={`flex min-h-[4.5rem] flex-col items-start justify-center rounded-[18px] px-3 py-3 text-left ${
                  profileType === 'business'
                    ? 'bg-[var(--tg-header)] text-[var(--tg-lime)]'
                    : 'bg-[var(--tg-surface)] text-[var(--tg-muted)]'
                }`}
                onClick={() => setProfileType('business')}
              >
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
                  <Briefcase size={14} />
                  {uk ? 'Бізнес' : 'Бизнес'}
                </span>
                <span className={`mt-1 text-[11px] font-medium ${profileType === 'business' ? 'text-white/70' : 'opacity-70'}`}>
                  {uk ? 'Вітрина компанії' : 'Витрина компании'}
                </span>
              </button>
            </div>
          </div>
        ) : null}

        <div className="order-2 lg:order-none lg:col-start-1">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {category === 'services_work'
              ? uk
                ? 'Фото (необовʼязково)'
                : 'Фото (необязательно)'
              : uk
                ? 'Фото *'
                : 'Фото *'}
          </label>
          <ListingPhotoGrid
            items={photos}
            onAdd={addPhotos}
            onRemove={removePhoto}
            onMove={movePhoto}
            adding={addingPhotos}
            coverLabel={uk ? 'Обкладинка' : 'Обложка'}
            addLabel={uk ? 'Додати фото' : 'Добавить фото'}
            addMoreLabel={uk ? 'Додати ще фото' : 'Добавить ещё фото'}
            emptyHint={
              uk
                ? 'Можна обрати кілька фото одразу'
                : 'Можно выбрать несколько фото сразу'
            }
            reorderHint={
              uk
                ? 'Перетягніть, щоб змінити порядок'
                : 'Перетащите, чтобы изменить порядок'
            }
          />
        </div>

        <div className="order-3 lg:order-none lg:col-start-2">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {uk ? 'Назва *' : 'Название *'}
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, LISTING_TITLE_MAX))}
            placeholder={uk ? 'Наприклад: iPhone 13 128GB' : 'Например: iPhone 13 128GB'}
            className="tg-field"
            maxLength={LISTING_TITLE_MAX}
          />
        </div>

        <div className="order-4 lg:order-none lg:col-start-2">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {t.description}
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, LISTING_DESCRIPTION_MAX))}
            placeholder={
              uk ? 'Стан, комплектація, причина продажу…' : 'Состояние, комплектация, причина продажи…'
            }
            rows={4}
            className="tg-field resize-none"
            maxLength={LISTING_DESCRIPTION_MAX}
          />
        </div>

        <div className="order-5 lg:order-none lg:col-start-2">
          <div className="mb-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setIsFree(!isFree);
                if (!isFree) setIsNegotiable(false);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-semibold ${
                isFree ? chipOn : chipIdle
              }`}
            >
              <CheckBox on={isFree} />
              {uk ? 'Безкоштовно' : 'Бесплатно'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsNegotiable(!isNegotiable);
                if (!isNegotiable) setIsFree(false);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-semibold ${
                isNegotiable ? chipOn : chipIdle
              }`}
            >
              <CheckBox on={isNegotiable} />
              {uk ? 'Договірна' : 'Договорная'}
            </button>
          </div>
          {!isFree && !isNegotiable ? (
            <div className="flex items-center gap-2">
              <input
                value={price}
                onChange={(e) => {
                  const raw = e.target.value.replace(',', '.');
                  let numeric = raw.replace(/[^0-9.]/g, '');
                  const parts = numeric.split('.');
                  if (parts.length > 2) numeric = `${parts[0]}.${parts.slice(1).join('')}`;
                  setPrice(numeric);
                }}
                placeholder={uk ? 'Ціна' : 'Цена'}
                inputMode="decimal"
                className="tg-field flex-1"
              />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCurrencyOpen((v) => !v)}
                  className="tg-field flex min-w-[80px] items-center gap-0.5"
                >
                  <span className="font-medium">
                    {currency === 'UAH' ? '₴' : currency === 'EUR' ? '€' : '$'}
                  </span>
                  <ChevronDown size={16} className={`text-[var(--tg-muted)] ${currencyOpen ? 'rotate-180' : ''}`} />
                </button>
                {currencyOpen ? (
                  <div className="absolute right-0 z-20 mt-2 w-28 overflow-hidden rounded-xl border border-[var(--tg-border)] bg-white shadow-lg">
                    {(['EUR', 'USD', 'UAH'] as const).map((code) => (
                      <button
                        key={code}
                        type="button"
                        className="flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-[var(--tg-surface)]"
                        onClick={() => {
                          setCurrency(code);
                          setCurrencyOpen(false);
                        }}
                      >
                        {code}
                        {currency === code ? <span>✓</span> : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="order-6 lg:order-none lg:col-start-1">
          <label className="mb-3 block text-sm font-medium text-[var(--tg-ink)]">
            {uk ? 'Розділ *' : 'Раздел *'}
          </label>
          <div className="flex flex-wrap gap-2">
            {WEB_CATEGORIES.map((cat) => {
              const active = selectedNavId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.dbIds[0]);
                    if (cat.id === 'jobs') {
                      setSubcategory(
                        subcategory && JOB_SUBCATEGORIES.includes(subcategory as (typeof JOB_SUBCATEGORIES)[number])
                          ? subcategory
                          : 'vacancies',
                      );
                    } else {
                      setSubcategory('');
                    }
                  }}
                  className={active ? chipOn : chipIdle}
                >
                  {t.categories[cat.localeKey]}
                </button>
              );
            })}
          </div>
        </div>

        {menu?.subs?.length ? (
          <div className="order-7 lg:order-none lg:col-start-1">
            <label className="mb-3 block text-sm font-medium text-[var(--tg-ink)]">
              {t.subcategory}
            </label>
            <div className="flex flex-wrap gap-2">
              {selectedNavId !== 'jobs' ? (
                <button
                  type="button"
                  onClick={() => setSubcategory('')}
                  className={subcategory === '' ? chipOn : chipIdle}
                >
                  {uk ? 'Усі типи' : 'Все типы'}
                </button>
              ) : null}
              {menu.subs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubcategory(item.id)}
                  className={subcategory === item.id ? chipOn : chipIdle}
                >
                  {formatSubcategoryLabel(item.id, lang === 'uk' ? 'uk' : 'ru') || item.id}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="relative order-8 lg:order-none lg:col-start-1">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {uk ? 'Стан' : 'Состояние'}
          </label>
          <button
            type="button"
            onClick={() => setConditionOpen((v) => !v)}
            className="tg-field flex items-center justify-between"
          >
            <span className="font-medium">{selectedCondition.label}</span>
            <ChevronDown size={20} className={`text-[var(--tg-muted)] ${conditionOpen ? 'rotate-180' : ''}`} />
          </button>
          {conditionOpen ? (
            <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-[var(--tg-border)] bg-white shadow-lg">
              {conditions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setCondition(option.value);
                    setConditionOpen(false);
                  }}
                  className={`flex w-full items-center px-4 py-3 text-sm hover:bg-[var(--tg-surface)] ${
                    condition === option.value ? 'bg-[var(--tg-lime-soft)] font-semibold' : ''
                  }`}
                >
                  {option.label}
                  {condition === option.value ? <span className="ml-auto">✓</span> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="order-9 lg:order-none lg:col-start-1">
          <CitySearchField
            value={location}
            onChange={setLocation}
            lang={lang}
            label={uk ? 'Локація *' : 'Локация *'}
            required
          />
        </div>

        <div className="order-10 rounded-2xl border border-[var(--tg-border)] bg-white p-4 lg:order-none lg:col-start-2">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-[var(--tg-ink)]">
              {uk ? 'Автопродовження' : 'Автопродление'}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--tg-muted)]">
              {uk
                ? 'Оголошення автоматично продовжиться на 30 днів'
                : 'Объявление автоматически продлится на 30 дней'}
            </p>
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-[var(--tg-border)] accent-[var(--tg-olive)]"
              checked={autoRenew}
              onChange={(e) => setAutoRenew(e.target.checked)}
            />
            <span className="text-sm font-medium text-[var(--tg-ink)]">
              {uk ? 'Увімкнути автопродовження' : 'Включить автопродление'}
            </span>
            <Info className="ml-auto h-5 w-5 text-[var(--tg-muted)]" />
          </label>
        </div>

        {isEdit ? (
          <div className="order-11 rounded-2xl border border-[var(--tg-border)] bg-white p-4 lg:order-none lg:col-start-2">
            <h3 className="text-sm font-semibold text-[var(--tg-ink)]">
              {uk ? 'Статус оголошення' : 'Статус объявления'}
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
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
                  className={`rounded-full px-4 py-2 text-[13px] font-semibold ${
                    listingStatus === opt.id
                      ? 'bg-[var(--tg-header)] text-white'
                      : 'border border-[var(--tg-border)] text-[var(--tg-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDelete(true)}
              className="mt-4 inline-flex rounded-full border border-red-200 px-4 py-2 text-[13px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              {deleting ? (uk ? 'Видаляємо…' : 'Удаляем…') : uk ? 'Видалити оголошення' : 'Удалить объявление'}
            </button>
          </div>
        ) : null}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--tg-border)] bg-white/95 py-3 backdrop-blur-md safe-bottom">
        {missingHint ? (
          <p className="tg-container mb-2 text-center text-[12px] text-[var(--tg-muted)]">{missingHint}</p>
        ) : null}
        <div className="tg-container flex gap-2">
          <Link
            href={withLang(isEdit ? '/profile' : '/sell', lang)}
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-[var(--tg-border)] text-sm font-semibold text-[var(--tg-ink)]"
          >
            {uk ? 'Скасувати' : 'Отмена'}
          </Link>
          <button
            type="submit"
            disabled={loading || addingPhotos}
            className="tg-btn-lime h-12 flex-1 justify-center text-sm disabled:opacity-50"
          >
            {loading
              ? uk
                ? isEdit
                  ? 'Зберігаємо…'
                  : 'Публікуємо…'
                : isEdit
                  ? 'Сохраняем…'
                  : 'Публикуем…'
              : isEdit
                ? t.save
                : t.publish}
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
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPackagePayMethod('balance')}
                className={packagePayMethod === 'balance' ? 'tg-chip tg-chip-on' : 'tg-chip'}
              >
                {uk ? 'З балансу' : 'С баланса'}
                {walletBalance != null ? ` · €${walletBalance.toFixed(2)}` : ''}
              </button>
              <button
                type="button"
                onClick={() => setPackagePayMethod('direct')}
                className={packagePayMethod === 'direct' ? 'tg-chip tg-chip-on' : 'tg-chip'}
              >
                {uk ? 'Карткою' : 'Картой'}
              </button>
            </div>
            <div className="mt-4 grid gap-2.5">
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
                              paymentMethod: packagePayMethod,
                              lang: uk ? 'uk' : 'ru',
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok) {
                            setError(
                              data.error === 'Insufficient balance'
                                ? uk
                                  ? 'Недостатньо коштів на балансі'
                                  : 'Недостаточно средств на балансе'
                                : data.error || t.authError,
                            );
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
                    className="flex items-center justify-between rounded-2xl bg-[var(--tg-surface)] px-4 py-3.5 text-left text-[13px] font-semibold"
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
              className="mt-5 w-full text-center text-[13px] font-medium text-[var(--tg-muted)]"
              onClick={() => setShowPackageModal(false)}
            >
              {uk ? 'Закрити' : 'Закрыть'}
            </button>
          </div>
        </div>
      ) : null}

      <ConfirmSheet
        open={confirmDelete}
        title={uk ? 'Видалити оголошення?' : 'Удалить объявление?'}
        text={
          uk
            ? 'Оголошення зникне з кабінету і каталогу. Цю дію не можна скасувати.'
            : 'Объявление исчезнет из кабинета и каталога. Это действие нельзя отменить.'
        }
        confirmLabel={uk ? 'Видалити' : 'Удалить'}
        cancelLabel={uk ? 'Скасувати' : 'Отмена'}
        danger
        busy={deleting}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          void (async () => {
            if (!initial?.id) return;
            setDeleting(true);
            try {
              const res = await fetch(`/api/listings/${initial.id}`, { method: 'DELETE' });
              if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                setError(data.error || t.authError);
                setConfirmDelete(false);
                return;
              }
              router.push(withLang('/profile', lang));
              router.refresh();
            } catch {
              setError(t.authError);
              setConfirmDelete(false);
            } finally {
              setDeleting(false);
            }
          })();
        }}
      />
    </form>
  );
}
