import { ru, type WebLocale } from '@/locales/ru';
import { uk } from '@/locales/uk';

export type Lang = 'ru' | 'uk';

export function getLocale(lang: Lang): WebLocale {
  return lang === 'uk' ? uk : ru;
}

export const CATEGORY_NAV: Array<{ id: keyof WebLocale['categories']; href: string }> = [
  { id: 'services', href: '/c/services' },
  { id: 'jobs', href: '/c/jobs' },
  { id: 'fashion', href: '/c/fashion' },
  { id: 'furniture', href: '/c/furniture' },
  { id: 'electronics', href: '/c/electronics' },
  { id: 'appliances', href: '/c/appliances' },
  { id: 'kids', href: '/c/kids' },
  { id: 'home', href: '/c/home' },
  { id: 'beauty', href: '/c/beauty' },
  { id: 'auto', href: '/c/auto' },
  { id: 'hobby', href: '/c/hobby' },
  { id: 'pets', href: '/c/pets' },
  { id: 'realty', href: '/c/realty' },
  { id: 'food', href: '/c/food' },
];
