import type { WebLocale } from '@/locales/ru';
import { JOB_SUBCATEGORIES } from '@/lib/categories';

export type MenuSub = { id: string };
export type MenuCategory = {
  /** Nav / locale key, or special `free`. */
  id: keyof WebLocale['categories'] | 'free';
  slug: string;
  href: string;
  subs: MenuSub[];
};

const SERVICE_SUBS = [
  'services',
  'repair_installation',
  'cleaning',
  'transportation',
  'beauty_health',
  'it_design_websites',
  'photo_video',
  'education_tutors',
  'translations',
  'auto_services',
  'consultations',
  'other_services',
] as const;

/** Desktop mega-menu tree (aligned with Mini App + web nav split). */
export const CATEGORY_MENU: MenuCategory[] = [
  {
    id: 'services',
    slug: 'services',
    href: '/c/services',
    subs: SERVICE_SUBS.map((id) => ({ id })),
  },
  {
    id: 'jobs',
    slug: 'jobs',
    href: '/c/jobs',
    subs: JOB_SUBCATEGORIES.map((id) => ({ id })),
  },
  {
    id: 'fashion',
    slug: 'fashion',
    href: '/c/fashion',
    subs: [
      'women_clothing',
      'women_shoes',
      'men_clothing',
      'men_shoes',
      'accessories',
      'hats',
      'other',
    ].map((id) => ({ id })),
  },
  {
    id: 'furniture',
    slug: 'furniture',
    href: '/c/furniture',
    subs: [
      'sofas_chairs',
      'wardrobes_chests',
      'tables_chairs',
      'beds_mattresses',
      'other',
    ].map((id) => ({ id })),
  },
  {
    id: 'electronics',
    slug: 'electronics',
    href: '/c/electronics',
    subs: [
      'smartphones',
      'computers_laptops',
      'tv_audio',
      'games_consoles',
      'accessories',
      'other',
    ].map((id) => ({ id })),
  },
  {
    id: 'appliances',
    slug: 'appliances',
    href: '/c/appliances',
    subs: ['large_appliances', 'small_appliances', 'kitchen_appliances', 'other'].map((id) => ({
      id,
    })),
  },
  {
    id: 'kids',
    slug: 'kids',
    href: '/c/kids',
    subs: ['toys', 'strollers_car_seats', 'clothing', 'beds_furniture', 'other'].map((id) => ({
      id,
    })),
  },
  {
    id: 'home',
    slug: 'home',
    href: '/c/home',
    subs: ['dishes', 'textiles', 'lighting', 'decor', 'tools', 'other'].map((id) => ({ id })),
  },
  {
    id: 'beauty',
    slug: 'beauty',
    href: '/c/beauty',
    subs: [
      'cosmetics',
      'perfumery',
      'personal_care',
      'health_products',
      'hygiene',
      'other',
    ].map((id) => ({ id })),
  },
  {
    id: 'auto',
    slug: 'auto',
    href: '/c/auto',
    subs: ['cars', 'tires_wheels', 'parts', 'accessories', 'child_seats', 'other'].map((id) => ({
      id,
    })),
  },
  {
    id: 'hobby',
    slug: 'hobby',
    href: '/c/hobby',
    subs: [
      'sports_equipment',
      'bikes_scooters',
      'music_instruments',
      'tourism',
      'collections_hobby',
      'books_learning',
      'other',
    ].map((id) => ({ id })),
  },
  {
    id: 'pets',
    slug: 'pets',
    href: '/c/pets',
    subs: ['sell_giveaway', 'pet_goods', 'pet_services', 'other'].map((id) => ({ id })),
  },
  {
    id: 'realty',
    slug: 'realty',
    href: '/c/realty',
    subs: [
      'rent_apartments',
      'sell_apartments',
      'rooms',
      'houses',
      'commercial',
      'garages_parking',
      'other',
    ].map((id) => ({ id })),
  },
  {
    id: 'food',
    slug: 'food',
    href: '/c/food',
    subs: ['homemade', 'products_grocery', 'catering', 'other'].map((id) => ({ id })),
  },
  {
    id: 'free',
    slug: 'free',
    href: '/search?free=1',
    subs: [],
  },
];

export function findMenuCategory(id: string): MenuCategory | undefined {
  return CATEGORY_MENU.find((c) => c.id === id || c.slug === id);
}

export function subcategoryHref(categoryHref: string, subId: string, langPrefix = ''): string {
  const base = categoryHref.startsWith('/search')
    ? categoryHref
    : `${categoryHref}${categoryHref.includes('?') ? '&' : '?'}sub=${encodeURIComponent(subId)}`;
  return langPrefix ? `${langPrefix}${base}` : base;
}
