import { demoFeed, demoPopular, demoRealty } from '@/lib/demo-data';
import type { ListingDetail } from '@/lib/listings';
import type { Lang } from '@/lib/i18n';
import type { WebListingCard } from '@/lib/home';

function allDemoCards(lang: Lang): WebListingCard[] {
  const popular = demoPopular(lang).flatMap((b) => b.tiles);
  const realty = demoRealty(lang).cards;
  const feed = demoFeed(lang).forYou;
  const byId = new Map<number, WebListingCard>();
  for (const card of [...popular, ...realty, ...feed]) byId.set(card.id, card);
  return [...byId.values()];
}

const DEMO_META: Record<
  number,
  { category: string; descriptionRu: string; descriptionUk: string; condition?: string }
> = {
  9101: {
    category: 'home',
    descriptionRu: 'Искусственная ёлка 230 см, в отличном состоянии. Самовывоз.',
    descriptionUk: 'Штучна ялинка 230 см, у відмінному стані. Самовивіз.',
    condition: 'used',
  },
  9102: {
    category: 'furniture',
    descriptionRu: 'Угловой диван, ткань, без пятен. Можно разобрать для перевозки.',
    descriptionUk: 'Кутовий диван, тканина, без плям. Можна розібрати для перевезення.',
    condition: 'used',
  },
  9201: {
    category: 'realty',
    descriptionRu: 'Светлая 2-комнатная квартира. Торг уместен. Показ по договорённости.',
    descriptionUk: 'Світла 2-кімнатна квартира. Торг доречний. Показ за домовленістю.',
  },
  9202: {
    category: 'realty',
    descriptionRu: 'Студия в центре, мебель, интернет. Долгосрочная аренда.',
    descriptionUk: 'Студія в центрі, меблі, інтернет. Довгострокова оренда.',
  },
  9203: {
    category: 'realty',
    descriptionRu: 'Дом с садом, парковка, тихое место.',
    descriptionUk: 'Будинок із садом, парковка, тихе місце.',
  },
  9204: {
    category: 'realty',
    descriptionRu: 'Комната в WG, коммунальные включены.',
    descriptionUk: 'Кімната в WG, комунальні включені.',
  },
  9301: {
    category: 'appliances',
    descriptionRu: 'Встраиваемый холодильник, работает исправно.',
    descriptionUk: 'Вбудований холодильник, працює справно.',
    condition: 'used',
  },
};

/** Demo listing detail when DB has no row (homepage mock ids 9xxx). */
export function getDemoListingDetail(id: number, lang: Lang): ListingDetail | null {
  const card = allDemoCards(lang).find((c) => c.id === id);
  if (!card) return null;

  const meta = DEMO_META[id] || {
    category: 'home',
    descriptionRu: card.title,
    descriptionUk: card.title,
  };

  return {
    id: card.id,
    title: card.title,
    description: lang === 'uk' ? meta.descriptionUk : meta.descriptionRu,
    priceLabel: card.priceLabel,
    previousPriceLabel: null,
    city: card.city,
    location: card.city,
    category: meta.category,
    subcategory: null,
    condition: meta.condition || null,
    views: 120 + (id % 80),
    favoritesCount: 3,
    status: 'active',
    images: card.imageUrl ? [card.imageUrl] : [],
    timeAgo: card.timeAgo || '',
    publishedLabel: '',
    isFree: /бесплат|безкошт/i.test(card.priceLabel),
    profileType: 'personal',
    expiresAt: null,
    autoRenew: false,
    promotionType: null,
    promotionEnds: null,
    userId: 0,
    originalPostUrl: null,
    contactUsername: null,
    seller: {
      kind: 'user',
      id: 0,
      userId: 0,
      name: 'TradeGround Demo',
      avatar: null,
      phone: null,
      username: null,
      telegram: null,
      href: '/seller/tradeground-demo-0',
      subtitle: null,
      rating: 5,
      reviewsCount: 0,
      memberSince: null,
    },
  };
}
