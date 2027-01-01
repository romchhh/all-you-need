import type { PopularBlock, RealtySectionData, WebBusinessCard, WebListingCard } from '@/lib/home';
import type { Lang } from '@/lib/i18n';
import { listingHref } from '@/lib/urls';

/** Visual mock data when shared DB is empty / unreachable — keeps the homepage looking alive. */

const DEMO_IMAGES = [
  'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=80',
];

function copy(lang: Lang, ru: string, uk: string) {
  return lang === 'uk' ? uk : ru;
}

export function demoBusinesses(lang: Lang): WebBusinessCard[] {
  return [
    {
      id: 9001,
      name: 'Möbel Montage Berlin',
      description: copy(lang, 'Сборка и ремонт мебели', 'Збирання та ремонт меблів'),
      city: copy(lang, 'Берлин', 'Берлін'),
      rating: 4.9,
      reviewsCount: 128,
      initials: 'MM',
      coverUrl: DEMO_IMAGES[0],
      logoUrl: null,
    },
    {
      id: 9002,
      name: 'Klar Logistik',
      description: copy(lang, 'Доставка по Германии', 'Доставка по Німеччині'),
      city: copy(lang, 'Гамбург', 'Гамбург'),
      rating: 5,
      reviewsCount: 64,
      initials: 'KL',
      coverUrl: DEMO_IMAGES[1],
      logoUrl: null,
    },
    {
      id: 9003,
      name: 'Auto Werkstatt',
      description: copy(lang, 'СТО и диагностика', 'СТО та діагностика'),
      city: copy(lang, 'Мюнхен', 'Мюнхен'),
      rating: 4.8,
      reviewsCount: 91,
      initials: 'AW',
      coverUrl: DEMO_IMAGES[2],
      logoUrl: null,
    },
    {
      id: 9004,
      name: 'Beauty Studio',
      description: copy(lang, 'Салон красоты', 'Салон краси'),
      city: copy(lang, 'Кёльн', 'Кельн'),
      rating: 5,
      reviewsCount: 42,
      initials: 'BS',
      coverUrl: DEMO_IMAGES[3],
      logoUrl: null,
    },
    {
      id: 9005,
      name: 'Home Clean Pro',
      description: copy(lang, 'Уборка квартир и офисов', 'Прибирання квартир і офісів'),
      city: copy(lang, 'Франкфурт', 'Франкфурт'),
      rating: 4.7,
      reviewsCount: 73,
      initials: 'HC',
      coverUrl: DEMO_IMAGES[4],
      logoUrl: null,
    },
  ];
}

function card(
  id: number,
  titleRu: string,
  titleUk: string,
  price: string,
  city: string,
  image: string,
  timeRu: string,
  timeUk: string,
  lang: Lang,
): WebListingCard {
  const title = copy(lang, titleRu, titleUk);
  return {
    id,
    href: listingHref(id, title),
    title,
    priceLabel: price,
    city,
    imageUrl: image,
    timeAgo: copy(lang, timeRu, timeUk),
  };
}

export function demoPopular(lang: Lang): PopularBlock[] {
  return [
    {
      key: 'home',
      href: '/c/home',
      tiles: [
        card(9101, 'Ёлочка 230 см', 'Ялинка 230 см', '50 €', 'Essen', DEMO_IMAGES[8], '2 ч назад', '2 год тому', lang),
        card(9102, 'Диван угловой', 'Диван кутовий', '320 €', 'Berlin', DEMO_IMAGES[1], '5 ч назад', '5 год тому', lang),
        card(9103, 'Лампа настольная', 'Лампа настільна', '25 €', 'Hamburg', DEMO_IMAGES[9], '1 дн. назад', '1 дн. тому', lang),
        card(9104, 'Посуда набор', 'Набір посуду', '40 €', 'Köln', DEMO_IMAGES[10], '3 дн. назад', '3 дн. тому', lang),
      ],
    },
    {
      key: 'fashion',
      href: '/c/fashion',
      tiles: [
        card(9111, 'Кроссовки Nike', 'Кросівки Nike', '80 €', 'München', DEMO_IMAGES[3], '1 ч назад', '1 год тому', lang),
        card(9112, 'Сумка кожаная', 'Шкіряна сумка', '60 €', 'Berlin', DEMO_IMAGES[2], '4 ч назад', '4 год тому', lang),
        card(9113, 'Куртка зимняя', 'Куртка зимова', '90 €', 'Düsseldorf', DEMO_IMAGES[11], '2 дн. назад', '2 дн. тому', lang),
        card(9114, 'Очки солнцезащитные', 'Окуляри сонцезахисні', '35 €', 'Stuttgart', DEMO_IMAGES[5], '6 ч назад', '6 год тому', lang),
      ],
    },
    {
      key: 'hobby',
      href: '/c/hobby',
      tiles: [
        card(9121, 'Очки для сноуборда', 'Окуляри для сноуборду', '10 €', 'Stuttgart', DEMO_IMAGES[5], '30 мин назад', '30 хв тому', lang),
        card(9122, 'Велосипед городской', 'Міський велосипед', '180 €', 'Leipzig', DEMO_IMAGES[4], '3 ч назад', '3 год тому', lang),
        card(9123, 'Гитара акустическая', 'Акустична гітара', '120 €', 'Dresden', DEMO_IMAGES[0], '1 дн. назад', '1 дн. тому', lang),
        card(9124, 'Набор гантелей', 'Набір гантелей', '45 €', 'Hannover', DEMO_IMAGES[6], '5 дн. назад', '5 дн. тому', lang),
      ],
    },
  ];
}

export function demoRealty(lang: Lang): RealtySectionData {
  return {
    key: 'realty',
    href: '/c/realty',
    heroImageUrl: DEMO_IMAGES[6],
    cards: [
      card(9201, '2-комн. квартира', '2-кімнатна квартира', copy(lang, 'Договорная', 'Договірна'), 'Gladbeck', DEMO_IMAGES[7], '1 ч назад', '1 год тому', lang),
      card(9202, 'Студия в центре', 'Студія в центрі', '890 €', 'Berlin', DEMO_IMAGES[6], '3 ч назад', '3 год тому', lang),
      card(9203, 'Дом с садом', 'Будинок із садом', '1 450 €', 'München', DEMO_IMAGES[8], '1 дн. назад', '1 дн. тому', lang),
      card(9204, 'Комната в WG', 'Кімната в WG', '450 €', 'Hamburg', DEMO_IMAGES[9], '2 дн. назад', '2 дн. тому', lang),
    ],
  };
}

export function demoFeed(lang: Lang): { forYou: WebListingCard[]; newest: WebListingCard[] } {
  const forYou = [
    card(9301, 'Встраиваемый холодильник', 'Вбудований холодильник', copy(lang, 'Договорная', 'Договірна'), 'Essen', DEMO_IMAGES[10], '5 мин назад', '5 хв тому', lang),
    card(9302, 'Отдам вещи', 'Віддам речі', copy(lang, 'Бесплатно', 'Безкоштовно'), 'Hamburg', DEMO_IMAGES[11], '1 ч назад', '1 год тому', lang),
    card(9303, 'Ёлочка 230 см', 'Ялинка 230 см', '50 €', 'Essen', DEMO_IMAGES[8], '2 ч назад', '2 год тому', lang),
    card(9304, 'Диван угловой серый', 'Диван кутовий сірий', '280 €', 'Berlin', DEMO_IMAGES[1], '4 ч назад', '4 год тому', lang),
    card(9305, 'MacBook Air M1', 'MacBook Air M1', '650 €', 'Köln', 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80', '6 ч назад', '6 год тому', lang),
    card(9306, 'Детская коляска', 'Дитячий візок', '120 €', 'Frankfurt', DEMO_IMAGES[9], '8 ч назад', '8 год тому', lang),
  ];
  const newest = [...forYou].reverse();
  return { forYou, newest };
}
