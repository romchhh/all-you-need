export interface Seller {
  name: string;
  avatar: string;
  phone: string;
  telegramId?: string;
  username?: string | null;
}

export interface BusinessSeller {
  businessName: string;
  logo: string | null;
  category: string;
  city: string;
  activeListingsCount: number;
  followersCount: number;
  memberSince: string;
  plan: string | null;
  telegram?: string | null;
  phone?: string | null;
  instagram?: string | null;
  website?: string | null;
  sellerTelegramId: string;
  sellerUsername?: string | null;
  rating?: number;
  reviewsCount?: number;
  telegramSince?: string;
}

export interface Listing {
  id: number;
  title: string;
  price: string;
  /** Попередня ціна (якщо нещодавно змінили). */
  previousPrice?: string | null;
  priceChangedAt?: string | null;
  currency?: 'UAH' | 'EUR' | 'USD';
  image: string;
  images?: string[];
  seller: Seller;
  category: string;
  subcategory?: string;
  description: string;
  location: string;
  views: number;
  posted: string;
  /** Коли оголошення схвалено й опубліковано на маркетплейсі (UTC). Для «щойно» важливіше за createdAt. */
  publishedAt?: string | null;
  createdAt?: string;
  condition?: 'new' | 'used';
  tags?: string[];
  isFree?: boolean;
  status?: 'active' | 'sold' | 'hidden' | 'pending' | 'pending_moderation' | 'rejected' | 'expired';
  moderationStatus?: 'pending' | 'rejected' | null;
  rejectionReason?: string;
  promotionType?: 'highlighted' | 'top_category' | 'vip' | null;
  promotionEnds?: string | null;
  expiresAt?: string | null;
  /** Автопродовження активності ще на 30 днів при закінченні терміну (лише власник). */
  autoRenew?: boolean;
  favoritesCount?: number;
  profileType?: 'personal' | 'business';
  /** true, якщо оголошення перенесли з особистого профілю на Business-вітрину. */
  movedFromPersonal?: boolean;
  businessSeller?: BusinessSeller | null;
  /** Оголошення з парсера — контакт «Написати» веде на @ автора з джерела. */
  fromParser?: boolean;
  /** Посилання на оригінальний пост (парсер), якщо немає @ автора. */
  originalPostUrl?: string | null;
  /** @ автора з parsed_items (не акаунт-агрегатор). */
  parserAuthorUsername?: string | null;
}

export interface Subcategory {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  subcategories?: Subcategory[];
}

