'use client';

import { useRouter } from 'next/navigation';
import { WEB_CATEGORIES } from '@/lib/categories';
import { findMenuCategory } from '@/lib/category-menu';
import { formatSubcategoryLabel } from '@/lib/listing-labels';
import { withLang } from '@/lib/locale-path';
import type { WebLocale } from '@/locales/ru';
import {
  BUSINESS_SPHERE_IDS,
  getBusinessDirectionLabel,
  getBusinessSphereLabel,
  getDirectionsForSphere,
} from '@/lib/business-spheres';

type Filters = {
  q?: string;
  city?: string;
  sort?: string;
  free?: boolean;
  category?: string;
  subcategory?: string;
  condition?: string;
  currency?: string;
  priceMin?: string;
  priceMax?: string;
  entity?: 'listings' | 'businesses';
  sphere?: string;
  direction?: string;
  serviceArea?: string;
  minRating?: string;
  bizSort?: string;
};

export function SearchFiltersBar({
  lang,
  t,
  filters,
  showEntityToggle = true,
  businessesOnly = false,
}: {
  lang: 'ru' | 'uk';
  t: WebLocale;
  filters: Filters;
  showEntityToggle?: boolean;
  businessesOnly?: boolean;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const menu = filters.category ? findMenuCategory(filters.category) : null;

  function apply(next: Partial<Filters>) {
    const merged = { ...filters, ...next };
    const params = new URLSearchParams();
    if (merged.q) params.set('q', merged.q);
    if (merged.city) params.set('city', merged.city);
    if (merged.sort && merged.sort !== 'newest') params.set('sort', merged.sort);
    if (merged.free) params.set('free', '1');
    if (merged.category) params.set('category', merged.category);
    if (merged.subcategory) params.set('sub', merged.subcategory);
    if (merged.condition) params.set('condition', merged.condition);
    if (merged.currency) params.set('currency', merged.currency);
    if (merged.priceMin) params.set('priceMin', merged.priceMin);
    if (merged.priceMax) params.set('priceMax', merged.priceMax);
    if (merged.entity === 'businesses') params.set('entity', 'businesses');
    if (merged.sphere) params.set('sphere', merged.sphere);
    if (merged.direction) params.set('direction', merged.direction);
    if (merged.serviceArea) params.set('area', merged.serviceArea);
    if (merged.minRating) params.set('minRating', merged.minRating);
    if (merged.bizSort && merged.bizSort !== 'followers') params.set('bizSort', merged.bizSort);
    const qs = params.toString();
    const path = businessesOnly ? '/businesses' : showEntityToggle ? '/search' : `/c/${merged.category || ''}`;
    router.push(`${withLang(path, lang)}${qs ? `?${qs}` : ''}`);
  }

  function commitPrice(field: 'priceMin' | 'priceMax', value: string) {
    apply({ [field]: value.trim() || undefined });
  }

  return (
    <div className="mb-5 space-y-3">
      {showEntityToggle ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => apply({ entity: 'listings' })}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
              filters.entity !== 'businesses'
                ? 'bg-[var(--tg-header)] text-white'
                : 'bg-[var(--tg-surface)] text-[var(--tg-ink)]'
            }`}
          >
            {uk ? 'Оголошення' : 'Объявления'}
          </button>
          <button
            type="button"
            onClick={() => apply({ entity: 'businesses' })}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
              filters.entity === 'businesses'
                ? 'bg-[var(--tg-header)] text-white'
                : 'bg-[var(--tg-surface)] text-[var(--tg-ink)]'
            }`}
          >
            {t.businesses}
          </button>
        </div>
      ) : null}

      {filters.entity === 'businesses' || businessesOnly ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select
            className="tg-field"
            value={filters.sphere || ''}
            onChange={(e) => apply({ sphere: e.target.value || undefined, direction: undefined, entity: 'businesses' })}
          >
            <option value="">{uk ? 'Усі сфери' : 'Все сферы'}</option>
            {BUSINESS_SPHERE_IDS.map((id) => (
              <option key={id} value={id}>
                {getBusinessSphereLabel(id, lang)}
              </option>
            ))}
          </select>
          <select
            className="tg-field"
            value={filters.direction || ''}
            onChange={(e) => apply({ direction: e.target.value || undefined, entity: 'businesses' })}
            disabled={!filters.sphere}
          >
            <option value="">{uk ? 'Усі напрями' : 'Все направления'}</option>
            {getDirectionsForSphere(filters.sphere || '').map((id) => (
              <option key={id} value={id}>
                {getBusinessDirectionLabel(id, lang)}
              </option>
            ))}
          </select>
          <select
            className="tg-field"
            value={filters.serviceArea || ''}
            onChange={(e) => apply({ serviceArea: e.target.value || undefined, entity: 'businesses' })}
          >
            <option value="">{uk ? 'Будь-яка зона' : 'Любая зона'}</option>
            <option value="city_only">{uk ? 'Лише місто' : 'Только город'}</option>
            <option value="city_radius">{uk ? 'Місто + радіус' : 'Город + радиус'}</option>
            <option value="all_germany">{uk ? 'Вся Німеччина' : 'Вся Германия'}</option>
          </select>
          <select
            className="tg-field"
            value={filters.minRating || ''}
            onChange={(e) => apply({ minRating: e.target.value || undefined, entity: 'businesses' })}
          >
            <option value="">{uk ? 'Будь-який рейтинг' : 'Любой рейтинг'}</option>
            <option value="4">4+</option>
            <option value="4.5">4.5+</option>
            <option value="5">5.0</option>
          </select>
          <select
            className="tg-field"
            value={filters.bizSort || 'followers'}
            onChange={(e) => apply({ bizSort: e.target.value || undefined, entity: 'businesses' })}
          >
            <option value="followers">{uk ? 'За підписниками' : 'По подписчикам'}</option>
            <option value="rating">{uk ? 'За рейтингом' : 'По рейтингу'}</option>
            <option value="newest">{uk ? 'Нові' : 'Новые'}</option>
          </select>
        </div>
      ) : null}

      {filters.entity !== 'businesses' && !businessesOnly ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {showEntityToggle ? (
            <select
              className="tg-field"
              value={filters.category || ''}
              onChange={(e) =>
                apply({ category: e.target.value || undefined, subcategory: undefined })
              }
            >
              <option value="">{uk ? 'Усі категорії' : 'Все категории'}</option>
              {WEB_CATEGORIES.map((item) => (
                <option key={item.id} value={item.slug}>
                  {t.categories[item.localeKey]}
                </option>
              ))}
            </select>
          ) : null}
          {menu?.subs?.length ? (
            <select
              className="tg-field"
              value={filters.subcategory || ''}
              onChange={(e) => apply({ subcategory: e.target.value || undefined })}
            >
              <option value="">{uk ? 'Усі підкатегорії' : 'Все подкатегории'}</option>
              {menu.subs.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatSubcategoryLabel(item.id, lang) || item.id}
                </option>
              ))}
            </select>
          ) : null}
          <select
            className="tg-field"
            value={filters.condition || ''}
            onChange={(e) => apply({ condition: e.target.value || undefined })}
          >
            <option value="">{uk ? 'Будь-який стан' : 'Любое состояние'}</option>
            <option value="new">{uk ? 'Нове' : 'Новое'}</option>
            <option value="used">{uk ? 'Б/в' : 'Б/у'}</option>
          </select>
          <select
            className="tg-field"
            value={filters.currency || ''}
            onChange={(e) => apply({ currency: e.target.value || undefined })}
          >
            <option value="">{uk ? 'Будь-яка валюта' : 'Любая валюта'}</option>
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="UAH">UAH</option>
          </select>
          <input
            className="tg-field"
            inputMode="decimal"
            defaultValue={filters.priceMin || ''}
            placeholder={uk ? 'Ціна від' : 'Цена от'}
            onBlur={(e) => commitPrice('priceMin', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitPrice('priceMin', (e.target as HTMLInputElement).value);
              }
            }}
          />
          <input
            className="tg-field"
            inputMode="decimal"
            defaultValue={filters.priceMax || ''}
            placeholder={uk ? 'Ціна до' : 'Цена до'}
            onBlur={(e) => commitPrice('priceMax', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitPrice('priceMax', (e.target as HTMLInputElement).value);
              }
            }}
          />
          <button
            type="button"
            onClick={() => apply({ free: !filters.free })}
            className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ${
              filters.free
                ? 'bg-[var(--tg-lime)] text-[var(--tg-ink)]'
                : 'bg-[var(--tg-surface)] text-[var(--tg-ink)]'
            }`}
          >
            {uk ? 'Безкоштовно' : 'Бесплатно'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
