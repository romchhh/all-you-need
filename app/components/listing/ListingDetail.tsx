import { ArrowLeft, Heart, Share2, Send, MessageCircle, User, MapPin, Clock, X, TrendingUp, Phone, Eye, LayoutGrid } from 'lucide-react';
import { Listing } from '@/types';
import { TelegramWebApp } from '@/types/telegram';
import { ImageGallery } from '@/components/listing/ImageGallery';
import { SimilarListingsStrip } from '@/components/listing/SimilarListingsStrip';
import { ListingCard } from '@/components/listing/ListingCard';
import { ShareModal } from '@/components/modals/ShareModal';
import { ImageViewModal } from '@/components/modals/ImageViewModal';
import { PhoneModal } from '@/components/modals/PhoneModal';
import dynamic from 'next/dynamic';
import { getAvatarColor } from '@/utils/avatarColors';
import { getListingShareLink } from '@/utils/botLinks';
import { resolvePaymentTelegramId } from '@/utils/paymentTelegramId';
import {
  buildSellerContactMessage,
  getListingContactUrl,
  openSellerContactViaTelegramShare,
  openSellerTelegramChat,
  openTelegramDeepLink,
  resolveSellerContactLang,
} from '@/utils/sellerContact';
import { isParserAggregatorListing } from '@/utils/listingDescriptionDisplay';
import { resolveListingOriginalPostUrl } from '@/lib/listingContactResolve';
import { resolveListingContactAction, resolveListingContactUsername } from '@/lib/listingContactResolve';
import { trackAnalytics } from '@/utils/analyticsClient';
import { ANALYTICS_EVENTS, ANALYTICS_EVENT_GROUPS } from '@/constants/analyticsEvents';
import { useTelegram } from '@/features/telegram/hooks/useTelegram';
import {
  ensureTelegramViewportFullscreen,
  expandTelegramViewportIfMobile,
  syncTelegramHeaderInsets,
} from '@/lib/telegram/telegramViewport';
import { useUser } from '@/features/user/hooks/useUser';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSwipeBack } from '@/features/ui/hooks/useSwipeBack';
import { usePullToRefresh } from '@/features/ui/hooks/usePullToRefresh';
import { useToast } from '@/features/ui/hooks/useToast';
import { Toast } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useState, useEffect, useMemo, useLayoutEffect, useCallback, useRef } from 'react';
import { getCurrencySymbol } from '@/utils/currency';
import { formatTimeAgo } from '@/utils/formatTime';
import { getListingDisplayDate, parseDbDate } from '@/utils/parseDbDate';
import { descriptionWithLinks } from '@/utils/descriptionLinks';
import { formatListingDescriptionForDisplay } from '@/utils/listingDescriptionDisplay';
import { BusinessSellerBlock } from '@/components/business/BusinessSellerBlock';
import { useRouter, useParams } from 'next/navigation';
import { FixedLogoHeader, OVERLAY_BACK_BUTTON_TOP_CLASS } from '@/components/layout/FixedLogoHeader';
import { getCategories } from '@/constants/categories';
import { getListingCategoryLabel } from '@/lib/listings/categoryLabel';
import {
  resolveListingCategoryFilter,
  toBazaarHomeCategoryFilter,
} from '@/lib/listings/categoryFilter';
import { navigateToListingCategoryResolved } from '@/lib/listings/navigation';
import { buildListingImageUrl, resolveListingGalleryImages } from '@/lib/listings/imageUrl';
import { isPriceChangeFresh } from '@/lib/listings/priceChangeDisplay';
import { useTheme } from '@/contexts/ThemeContext';
import { listingDistributeButtonClass } from '@/lib/ui/listingDistributeCta';
import { peekDistributeResume } from '@/lib/share/distributeResume';
import { getAppearanceClasses } from '@/utils/appearanceClasses';
import { ListingAutoRenewSection } from '@/components/listing/ListingAutoRenewSection';
import { shouldShowListingFavorites, shouldShowListingViews } from '@/lib/listings/viewsDisplay';
import { guestListingCopy } from '@/utils/guestListingCopy';
import { displayListingFavoritesCount, displayListingViews } from '@/lib/listings/displayStats';
import { BRAND_GREEN_ON_DARK, BRAND_GREEN_PRICE_ON_LIGHT } from '@/constants/brandColors';
import { normalizeTelegramIdForDb } from '@/lib/dbSql';

// Динамічний імпорт PromotionModal та PaymentSummaryModal
const PromotionModal = dynamic(() => import('@/components/modals/PromotionModal'), {
  ssr: false,
});
const PaymentSummaryModal = dynamic(() => import('@/components/modals/PaymentSummaryModal').then(mod => ({ default: mod.PaymentSummaryModal })), {
  ssr: false,
});
const DistributeListingModal = dynamic(
  () =>
    import('@/components/modals/DistributeListingModal').then((m) => ({
      default: m.DistributeListingModal,
    })),
  { ssr: false }
);

// Функція для форматування дати публікації
const formatPublicationDate = (dateInput: string | Date, lang: 'uk' | 'ru'): string => {
  if (dateInput === '' || dateInput == null) return '';
  const date =
    dateInput instanceof Date
      ? dateInput
      : parseDbDate(dateInput) ?? new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  const monthsUk = [
    'січня', 'лютого', 'березня', 'квітня', 'травня', 'червня',
    'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'
  ];
  
  const monthsRu = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];
  
  const months = lang === 'ru' ? monthsRu : monthsUk;
  const day = date.getDate();
  const month = months[date.getMonth()];
  
  return `${day} ${month}`;
};

interface ListingDetailProps {
  listing: Listing;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (id: number) => void;
  onSelectListing?: (listing: Listing) => void;
  onViewSellerProfile?: (
    telegramId: string,
    name: string,
    avatar: string,
    username?: string,
    phone?: string,
    listingProfileType?: 'personal' | 'business',
  ) => void;
  favorites: Set<number>;
  tg: TelegramWebApp | null;
  onBack?: () => void;
  /** Перейти до каталогу з фільтром категорії цього оголошення. */
  onNavigateToCategory?: (categoryId: string, subcategoryId: string | null) => void;
  /** Оновити кеш оголошення у батька після зміни автопродовження (щоб проп `autoRenew` збігався з БД). */
  onAutoRenewPersist?: (listingId: number, autoRenew: boolean) => void;
}

export const ListingDetail = ({ 
  listing: initialListing, 
  isFavorite, 
  onClose, 
  onToggleFavorite,
  onSelectListing,
  onViewSellerProfile,
  favorites,
  tg,
  onBack,
  onNavigateToCategory,
  onAutoRenewPersist,
}: ListingDetailProps) => {
  const [listing, setListing] = useState(initialListing);
  const favoriteCountDeltaRef = useRef(0);

  useEffect(() => {
    favoriteCountDeltaRef.current = 0;
    setListing(initialListing);
  }, [initialListing.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/listings/${initialListing.id}`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as Listing;
        if (!cancelled) {
          setListing((prev) => ({ ...prev, ...data }));
        }
      } catch {
        // ignore — лишаємо дані зі списку
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialListing.id]);

  useEffect(() => {
    trackAnalytics({
      eventName: ANALYTICS_EVENTS.listingView,
      eventGroup: ANALYTICS_EVENT_GROUPS.listing,
      entityType: 'listing',
      entityId: String(initialListing.id),
      metadata: { category: initialListing.category },
    });
  }, [initialListing.id, initialListing.category]);

  const sellerUsername = listing.seller.username;
  const sellerPhone = listing.seller.phone;
  const images = resolveListingGalleryImages(listing);
  const [sellerListings, setSellerListings] = useState<Listing[]>([]);
  const [categoryListings, setCategoryListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [sellerHasMore, setSellerHasMore] = useState(false);
  const [categoryHasMore, setCategoryHasMore] = useState(false);
  const [sellerOffset, setSellerOffset] = useState(0);
  const [categoryOffset, setCategoryOffset] = useState(0);
  const [sellerTotal, setSellerTotal] = useState(0);
  const [categoryTotal, setCategoryTotal] = useState(0);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showDistributeModal, setShowDistributeModal] = useState(false);
  const [distributeResumeReady, setDistributeResumeReady] = useState(false);

  useEffect(() => {
    if (showDistributeModal) {
      setDistributeResumeReady(false);
      return;
    }
    setDistributeResumeReady(Boolean(peekDistributeResume(listing.id)));
  }, [showDistributeModal, listing.id]);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [showPromotionModal, setShowPromotionModal] = useState(false);
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [showPaymentSummaryModal, setShowPaymentSummaryModal] = useState(false);
  const [selectedPromotionType, setSelectedPromotionType] = useState<string | null>(null);
  const [userBalance, setUserBalance] = useState<number>(0);
  const [showMarkSoldConfirm, setShowMarkSoldConfirm] = useState(false);
  const { user: currentUser } = useTelegram();
  const { profile } = useUser();

  const { t, language } = useLanguage();
  const { toast, showToast, hideToast } = useToast();
  const router = useRouter();
  const params = useParams();
  const lang = (params?.lang as string) || 'uk';
  const isSeoListingRoute = Boolean((params as any)?.id);
  const categories = useMemo(() => getCategories(t), [t]);
  const isTelegramEnv = !!tg;
  const { isLight } = useTheme();
  const ac = getAppearanceClasses(isLight);
  /** Нижня CTA на сторінці товару: у темній темі — фірмовий світло-зелений (BRAND_GREEN_ON_DARK) */
  const listingDistributeCtaClass = listingDistributeButtonClass(isLight);
  const listingPrimaryCtaClass = isLight
    ? 'bg-[#C8E6A0] text-[#1a1a1a] hover:opacity-90 active:opacity-80 [&_svg]:text-[#1a1a1a]'
    : 'border-none bg-[#C8E6A0] text-[#0f1408] shadow-[0_0_22px_rgba(200,230,160,0.48)] hover:bg-[#dff5c0] hover:shadow-[0_0_28px_rgba(200,230,160,0.58)] [&_svg]:text-[#0f1408]';
  const isGuestBrowserView = isSeoListingRoute || !isTelegramEnv;
  const guestTelegramCtaClass = `w-full rounded-xl border-none px-4 py-2.5 font-montserrat text-sm font-semibold flex cursor-pointer flex-row items-center justify-center gap-2 text-center transition-colors ${listingPrimaryCtaClass}`;

  const categoryLabel = useMemo(
    () => getListingCategoryLabel(categories, listing.category, listing.subcategory, t),
    [categories, listing.category, listing.subcategory, t]
  );
  const telegramShareImageUrl = useMemo(() => {
    const publicBaseUrl =
      process.env.NEXT_PUBLIC_BASE_URL ||
      process.env.NEXT_PUBLIC_WEBAPP_URL ||
      'https://tradegrnd.com';
    const candidate = listing.images?.[0] || listing.image;
    const normalizedCandidate = (candidate || '').split('?')[0].replace(/^\/+/, '');
    const parsedPhotosMatch = normalizedCandidate.match(
      /(?:^|\/)parsed_photos\/(.+)$/
    );
    const rawUrl = parsedPhotosMatch
      ? `/api/parsed-images/${parsedPhotosMatch[1]}`
      : buildListingImageUrl(candidate);
    if (!rawUrl) return '';
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl;
    return new URL(rawUrl, publicBaseUrl).toString();
  }, [listing.image, listing.images]);
  const displayDescription = useMemo(
    () =>
      formatListingDescriptionForDisplay(
        listing.description || '',
        listing.seller.username,
        listing.seller.telegramId
      ),
    [listing.description, listing.seller.username, listing.seller.telegramId]
  );
  const telegramShareDescription = useMemo(() => {
    const raw = displayDescription;
    // Прибираємо службовий хвіст парсера (лінк на оригінал + канал-джерело)
    const cleaned = raw
      .replace(/🔗\s*Оригінальне оголошення:[\s\S]*$/i, '')
      .replace(/🔗\s*Оригинальное объявление:[\s\S]*$/i, '')
      .replace(/📢\s*Оголошення знайдено з\s*@[\w\d_]+[\s\S]*$/i, '')
      .replace(/📢\s*Объявление найдено из\s*@[\w\d_]+[\s\S]*$/i, '');
    return cleaned.replace(/\s+/g, ' ').trim().slice(0, 180);
  }, [displayDescription]);
  
  // Визначення мобільної версії (безпечно для SSR)
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  // Форматуємо час на клієнті з перекладами
  const formattedTime = useMemo(() => {
    const d = getListingDisplayDate(listing);
    if (d) return formatTimeAgo(d, t);
    return listing.posted || '';
  }, [listing.createdAt, listing.publishedAt, listing.posted, t]);

  const shownViews = useMemo(
    () => displayListingViews(listing),
    [listing.views, listing.createdAt, listing.publishedAt, listing.posted]
  );
  const shownFavorites = useMemo(
    () => displayListingFavoritesCount(listing),
    [listing.favoritesCount, listing.createdAt, listing.publishedAt, listing.posted]
  );
  
  const viewerTelegramIdStr = useMemo(
    () =>
      normalizeTelegramIdForDb(currentUser?.id ?? profile?.telegramId) ||
      String(currentUser?.id || profile?.telegramId || '').trim(),
    [currentUser?.id, profile?.telegramId]
  );

  // Перевіряємо, чи це власне оголошення (особистий або business-вітрина)
  const isOwnListing = useMemo(() => {
    const viewerId = viewerTelegramIdStr;
    if (!viewerId) return false;

    const sellerId = normalizeTelegramIdForDb(listing.seller.telegramId);
    if (sellerId && sellerId === viewerId) return true;

    const businessOwnerId = normalizeTelegramIdForDb(listing.businessSeller?.sellerTelegramId);
    if (businessOwnerId && businessOwnerId === viewerId) return true;

    return false;
  }, [
    viewerTelegramIdStr,
    listing.seller.telegramId,
    listing.businessSeller?.sellerTelegramId,
  ]);

  const listingStatusNorm = String(listing.status || 'active').trim().toLowerCase();
  const canDistributeOwnListing =
    isOwnListing && listingStatusNorm === 'active' && isTelegramEnv && Boolean(viewerTelegramIdStr);

  const parserOriginalPostUrl = useMemo(
    () => resolveListingOriginalPostUrl(listing.description, listing.originalPostUrl),
    [listing.description, listing.originalPostUrl]
  );

  const handleContactSeller = useCallback(() => {
    if (isOwnListing) {
      setShowPromotionModal(true);
      tg?.HapticFeedback?.impactOccurred('light');
      return;
    }

    const contactLang = resolveSellerContactLang(language);
    const listingUrl = getListingContactUrl(listing.id);
    const action = resolveListingContactAction(listing);

    trackAnalytics({
      eventName: ANALYTICS_EVENTS.contactSeller,
      eventGroup: ANALYTICS_EVENT_GROUPS.engagement,
      telegramId: currentUser?.id || profile?.telegramId || undefined,
      entityType: 'listing',
      entityId: String(listing.id),
      metadata: {
        contactSource: listing.fromParser ? 'parser_author' : 'seller_profile',
        contactKind: action.kind,
      },
    });

    const message = buildSellerContactMessage(listing.title, listingUrl, contactLang, {
      listingId: listing.id,
      imageUrl: telegramShareImageUrl || undefined,
    });
    const result =
      action.kind === 'telegram_dm'
        ? openSellerTelegramChat(action.username, message, tg ?? undefined)
        : openSellerContactViaTelegramShare(listingUrl, message, tg ?? undefined);

    if (result.copied) {
      showToast(t('listing.contactMessageReady'), 'info');
    }
  }, [
    isOwnListing,
    listing,
    language,
    tg,
    currentUser?.id,
    profile?.telegramId,
    showToast,
    t,
    telegramShareImageUrl,
  ]);

  const contactUsernameForDisplay = useMemo(
    () =>
      resolveListingContactUsername(
        listing.seller.username,
        listing.seller.telegramId,
        listing.description,
        listing.businessSeller ?? null,
        listing.parserAuthorUsername ?? null
      ),
    [
      listing.seller.username,
      listing.seller.telegramId,
      listing.description,
      listing.businessSeller,
      listing.parserAuthorUsername,
    ]
  );

  const isParserAggregatorSeller = useMemo(
    () => isParserAggregatorListing(listing.seller.username, listing.seller.telegramId),
    [listing.seller.username, listing.seller.telegramId]
  );

  const persistAutoRenewToParent = useCallback(
    (next: boolean) => {
      onAutoRenewPersist?.(listing.id, next);
    },
    [listing.id, onAutoRenewPersist]
  );

  const handleBack = useCallback(() => {
    tg?.HapticFeedback.impactOccurred('light');
    // Розповсюдити відкрито → спочатку закриваємо (стан збереже модалка soft-close)
    if (showDistributeModal) {
      setShowDistributeModal(false);
      return;
    }
    // Після переходу на картку з Розповсюдити — «назад» повертає в модалку з правками
    if (peekDistributeResume(listing.id)) {
      setShowDistributeModal(true);
      setDistributeResumeReady(false);
      return;
    }
    if (onBack) {
      onBack();
    } else {
      onClose();
    }
  }, [onBack, onClose, tg, showDistributeModal, listing.id]);

  const handleOpenCategory = useCallback(() => {
    tg?.HapticFeedback.impactOccurred('light');
    const resolved = resolveListingCategoryFilter(
      categories,
      listing.category,
      listing.subcategory ?? null
    );
    if (!resolved) return;

    if (onNavigateToCategory) {
      const catalog = toBazaarHomeCategoryFilter(resolved);
      onNavigateToCategory(catalog.categoryId, catalog.subcategoryId);
      return;
    }

    navigateToListingCategoryResolved(router, lang, resolved);
  }, [
    categories,
    lang,
    listing.category,
    listing.subcategory,
    onNavigateToCategory,
    router,
    tg,
  ]);

  const buildCategoryListingsSearchParams = useCallback(
    (offset: number, opts?: { withSubcategory?: boolean }) => {
      const params = new URLSearchParams({
        limit: '12',
        offset: String(offset),
      });
      const resolved = resolveListingCategoryFilter(
        categories,
        listing.category,
        listing.subcategory ?? null
      );
      if (resolved) {
        params.set('category', resolved.categoryId);
        // Для «схожих» беремо батьківську категорію (як «дивитись ще»),
        // щоб стрічка не була порожньою на рідкісних підкатегоріях.
        if (opts?.withSubcategory && resolved.subcategoryId) {
          params.set('subcategory', resolved.subcategoryId);
        }
      }
      return params;
    },
    [categories, listing.category, listing.subcategory]
  );

  const listingHeaderActionClass = isLight
    ? 'border-gray-300/90 bg-white/95 text-gray-900 shadow-sm hover:bg-white'
    : 'border-white/25 bg-black/45 text-white backdrop-blur-md hover:bg-black/60';

  // Скролимо нагору при відкритті нового оголошення
  // useLayoutEffect виконується СИНХРОННО перед рендером - це ключ до успіху
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;

    // Вимкнення автоматичного відновлення позиції скролу браузером
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    // ЖОРСТКО фіксуємо scroll на 0 - СИНХРОННО, без behavior
    // Це критично для мобільних WebView
    document.body.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [listing.id]);
  
  // Додаткова перевірка через useEffect для мобільних WebView
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    // Перевіряємо і фіксуємо scroll після рендеру (для мобільних)
    const checkAndFixScroll = () => {
      if (window.scrollY > 10 || document.documentElement.scrollTop > 10) {
        document.body.style.scrollBehavior = 'auto';
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    };
    
    // Кілька спроб для мобільних WebView
    requestAnimationFrame(checkAndFixScroll);
    setTimeout(checkAndFixScroll, 50);
    setTimeout(checkAndFixScroll, 100);
  }, [listing.id]);

  // На мобільних — розгортаємо; з web_app-сповіщення синхронимо insets (лого/фото без зсуву)
  useEffect(() => {
    if (!tg) return;

    expandTelegramViewportIfMobile(tg);
    syncTelegramHeaderInsets(tg);
    ensureTelegramViewportFullscreen();
    tg.disableClosingConfirmation?.();

    const timers = [80, 250, 700].map((ms) =>
      setTimeout(() => {
        expandTelegramViewportIfMobile(tg);
        syncTelegramHeaderInsets(tg);
      }, ms)
    );
    return () => timers.forEach(clearTimeout);
  }, [tg, listing.id]);

  // Повні дані оголошення (опис, parser-поля) + фіксація перегляду
  useEffect(() => {
    let cancelled = false;
    const loadFullListing = async () => {
      try {
        const viewerId = resolvePaymentTelegramId(tg, profile?.telegramId || currentUser?.id);
        const url = viewerId
          ? `/api/listings/${initialListing.id}?viewerId=${encodeURIComponent(String(viewerId))}`
          : `/api/listings/${initialListing.id}`;

        const response = await fetch(url, { method: 'GET', cache: 'no-store' });
        if (cancelled) return;
        if (!response.ok) {
          console.error('Error loading listing details: HTTP', response.status, url);
          return;
        }
        const data = (await response.json()) as Listing;
        if (cancelled) return;
        setListing((prev) => ({
          ...prev,
          ...data,
          description: data.description?.trim() ? data.description : prev.description ?? '',
          seller: { ...prev.seller, ...data.seller },
          favoritesCount: Math.max(
            0,
            (data.favoritesCount ?? 0) + favoriteCountDeltaRef.current
          ),
        }));
      } catch (error) {
        console.error('Error loading listing details:', error);
      }
    };

    void loadFullListing();
    return () => {
      cancelled = true;
    };
  }, [initialListing.id, tg, profile?.telegramId, currentUser?.id]);

  // Завантаження балансу користувача
  const fetchUserBalance = async () => {
    const userTelegramId = currentUser?.id || profile?.telegramId;
    if (!userTelegramId) return;
    try {
      const response = await fetch(`/api/user/balance?telegramId=${userTelegramId}`);
      if (response.ok) {
        const data = await response.json();
        setUserBalance(data.balance || 0);
      }
    } catch (error) {
      console.error('Error fetching user balance:', error);
    }
  };

  // Обробка підтвердження оплати в PaymentSummaryModal
  const handlePaymentConfirm = async (paymentMethod: 'balance' | 'direct') => {
    if (!selectedPromotionType) return;
    
    const telegramId = resolvePaymentTelegramId(tg, currentUser?.id || profile?.telegramId);
    if (!telegramId) {
      showToast(t('common.error'), 'error');
      throw new Error('Missing telegramId');
    }
    
    try {
      const response = await fetch('/api/listings/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegramId,
          listingId: listing.id,
          promotionType: selectedPromotionType,
          paymentMethod,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const apiError = data.error || 'Failed to purchase promotion';
        if (apiError === 'Insufficient balance') {
          throw new Error(t('payment.insufficientBalance'));
        }
        if (apiError === 'Forbidden') {
          throw new Error(t('common.error'));
        }
        throw new Error(apiError);
      }

      if (data.paymentRequired && data.pageUrl) {
        tg?.HapticFeedback.notificationOccurred('success');
        showToast(t('payments.paymentInfo'), 'info');
        
        // Відкриваємо посилання на оплату всередині WebApp (не закриваємо його)
        // Використовуємо window.location.href для відкриття в тому ж вікні
        window.location.href = data.pageUrl;
        return;
      } else {
        showToast(t('promotions.promotionSuccess'), 'success');
        tg?.HapticFeedback.notificationOccurred('success');
        
        // Оновлюємо дані оголошення після успішної покупки реклами
        const viewerId = currentUser?.id;
        const url = viewerId 
          ? `/api/listings/${listing.id}?viewerId=${viewerId}`
          : `/api/listings/${listing.id}`;
        
        try {
          const updatedResponse = await fetch(url, {
            method: 'GET',
          });
          if (updatedResponse.ok) {
            const updatedListing = (await updatedResponse.json()) as Listing;
            setListing((prev) => ({ ...prev, ...updatedListing }));
          }
        } catch (error) {
          console.error('Error fetching updated listing:', error);
        }
      }

      setShowPaymentSummaryModal(false);
      setShowPromotionModal(false);
      setSelectedPromotionType(null);
    } catch (error: any) {
      console.error('Error purchasing promotion:', error);
      showToast(error.message || t('promotions.promotionError'), 'error');
      tg?.HapticFeedback.notificationOccurred('error');
      throw error;
    }
  };

  // Завжди явный personal|business — інакше API змішує вітрину бізнесу з особистими
  const relatedProfileType =
    listing.profileType === 'business' ? 'business' : 'personal';
  const sellerListingsProfileQuery = `&profileType=${relatedProfileType}`;

  // Стабільні ключі — без refetch при гідрації listing / зміні categories через t()
  const relatedSellerId = listing.seller.telegramId || '';
  const relatedCategory = listing.category || '';
  const relatedSubcategory = listing.subcategory || '';
  const relatedViewerId = currentUser?.id?.toString() || '';

  useEffect(() => {
    const abort = new AbortController();
    const listingId = listing.id;
    const profileQuery = `&profileType=${relatedProfileType}`;

    const fetchRelatedListings = async () => {
      try {
        setLoading(true);
        const sellerPromise = relatedSellerId
          ? fetch(
              `/api/listings?userId=${relatedSellerId}&viewerId=${relatedViewerId}&status=active&limit=12&offset=0${profileQuery}`,
              { signal: abort.signal }
            ).then(async (sellerResponse) => {
              if (!sellerResponse.ok) return;
              const sellerData = await sellerResponse.json();
              const filtered = (sellerData.listings || []).filter((l: Listing) => {
                if (l.id === listingId) return false;
                const pt = l.profileType === 'business' ? 'business' : 'personal';
                return pt === relatedProfileType;
              });
              setSellerListings(filtered);
              setSellerTotal(sellerData.total || 0);
              setSellerHasMore(filtered.length < (sellerData.total || 0) - 1);
              setSellerOffset(12);
            })
          : Promise.resolve();

        const similarPromise = fetch(
          `/api/listings/${listingId}/similar?limit=12&offset=0`,
          { signal: abort.signal }
        ).then(async (similarResponse) => {
          if (!similarResponse.ok) return;
          const similarData = await similarResponse.json();
          const filtered = (similarData.listings || []).filter(
            (l: Listing) => l.id !== listingId
          );
          setCategoryListings(filtered);
          setCategoryTotal(similarData.total || filtered.length);
          setCategoryHasMore(Boolean(similarData.hasMore));
          setCategoryOffset(filtered.length);
        });

        await Promise.all([sellerPromise, similarPromise]);
      } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') return;
        console.error('Error fetching related listings:', error);
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    };

    void fetchRelatedListings();
    return () => abort.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- навмисно лише стабільні примітиви
  }, [
    listing.id,
    relatedSellerId,
    relatedCategory,
    relatedSubcategory,
    relatedProfileType,
    relatedViewerId,
  ]);

  const loadMoreSellerListings = async () => {
    if (!listing.seller.telegramId) return;
    try {
      const viewerId = currentUser?.id?.toString() || '';
      // Додаємо фільтр status=active, щоб показувати тільки активні оголошення
      const response = await fetch(
        `/api/listings?userId=${listing.seller.telegramId}&viewerId=${viewerId}&status=active&limit=12&offset=${sellerOffset}${sellerListingsProfileQuery}`
      );
      if (response.ok) {
        const data = await response.json();
        const filtered = (data.listings || []).filter((l: Listing) => {
          if (l.id === listing.id) return false;
          const pt = l.profileType === 'business' ? 'business' : 'personal';
          return pt === relatedProfileType;
        });
        setSellerListings(prev => [...prev, ...filtered]);
        setSellerHasMore((sellerOffset + filtered.length) < ((data.total || 0) - 1));
        setSellerOffset(prev => prev + 12);
        tg?.HapticFeedback.impactOccurred('light');
      }
    } catch (error) {
      console.error('Error loading more seller listings:', error);
    }
  };

  const loadMoreCategoryListings = async () => {
    try {
      const response = await fetch(
        `/api/listings/${listing.id}/similar?limit=12&offset=${categoryOffset}`
      );
      if (response.ok) {
        const data = await response.json();
        const filtered = (data.listings || []).filter((l: Listing) => l.id !== listing.id);
        setCategoryListings((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...filtered.filter((l: Listing) => !seen.has(l.id))];
        });
        setCategoryHasMore(Boolean(data.hasMore));
        setCategoryOffset((prev) => prev + filtered.length);
        tg?.HapticFeedback.impactOccurred('light');
      }
    } catch (error) {
      console.error('Error loading more category listings:', error);
    }
  };

  // Додаємо свайп зліва для повернення назад
  const [swipeProgress, setSwipeProgress] = useState(0);
  
  useSwipeBack({
    onSwipeBack: onClose,
    onSwipeProgress: setSwipeProgress,
    enabled: true,
    tg
  });

  // Функція для оновлення даних
  const handleRefresh = async () => {
    try {
      // Оновлюємо основні дані оголошення
      const viewerId = currentUser?.id;
      const url = viewerId 
        ? `/api/listings/${listing.id}?viewerId=${viewerId}`
        : `/api/listings/${listing.id}`;
      
      const response = await fetch(url, {
        method: 'GET',
      });
      if (response.ok) {
        const data = (await response.json()) as Listing;
        setListing((prev) => ({ ...prev, ...data }));
      }

      // Оновлюємо пов'язані оголошення (тільки активні)
      if (listing.seller.telegramId) {
        const viewerIdStr = currentUser?.id?.toString() || '';
        // Додаємо фільтр status=active, щоб показувати тільки активні оголошення
        const sellerResponse = await fetch(
          `/api/listings?userId=${listing.seller.telegramId}&viewerId=${viewerIdStr}&status=active&limit=12&offset=0${sellerListingsProfileQuery}`
        );
        if (sellerResponse.ok) {
          const sellerData = await sellerResponse.json();
          const filtered = (sellerData.listings || []).filter((l: Listing) => {
            if (l.id === listing.id) return false;
            const pt = l.profileType === 'business' ? 'business' : 'personal';
            return pt === relatedProfileType;
          });
          setSellerListings(filtered);
          setSellerTotal(sellerData.total || 0);
          setSellerHasMore(filtered.length < ((sellerData.total || 0) - 1));
        }
      }
      
      const categoryResponse = await fetch(
        `/api/listings/${listing.id}/similar?limit=12&offset=0`
      );
      if (categoryResponse.ok) {
        const categoryData = await categoryResponse.json();
        const filtered = (categoryData.listings || []).filter((l: Listing) => l.id !== listing.id);
        setCategoryListings(filtered);
        setCategoryTotal(categoryData.total || filtered.length);
        setCategoryHasMore(Boolean(categoryData.hasMore));
        setCategoryOffset(filtered.length);
      }
    } catch (error) {
      console.error('Error refreshing listing:', error);
    }
  };

  // Додаємо pull-to-refresh
  const { isPulling, pullDistance, pullProgress, isRefreshing } = usePullToRefresh({
    onRefresh: handleRefresh,
    enabled: false, // Вимкнено
    threshold: 120,
    tg
  });

  const pageBackground = isLight
    ? 'radial-gradient(ellipse 90% 120% at 14% -8%, rgba(63, 83, 49, 0.1) 0%, transparent 52%), linear-gradient(180deg, #ffffff 0%, #f5f6f3 100%)'
    : 'radial-gradient(ellipse 80% 100% at 20% 0%, rgba(200, 230, 160, 0.28) 0%, transparent 40%), radial-gradient(ellipse 80% 100% at 88% 100%, rgba(200, 230, 160, 0.18) 0%, transparent 42%), #000000';

  return (
    <div 
      className="min-h-screen pb-[calc(env(safe-area-inset-bottom,0px)+9rem)] font-montserrat" 
      style={{ 
        position: 'relative', 
        overflowX: 'hidden',
        minHeight: '100vh',
        opacity: 1,
        display: 'block',
        visibility: 'visible',
        background: pageBackground,
        zIndex: 1
      }}
    >
      
      {/* Візуальний індикатор свайпу назад */}
      {swipeProgress > 0 && (
        <div 
          className="fixed inset-0 bg-black z-[45] pointer-events-none"
          style={{ 
            opacity: Math.min(swipeProgress / 150, 0.35),
            transition: swipeProgress === 0 ? 'opacity 0.3s ease-out' : 'none'
          }}
        />
      )}

      <FixedLogoHeader
        mode="window-fixed"
        zClassName="z-[50]"
        paddingX={false}
        outerClassName="px-4 lg:px-6 xl:px-8"
        onClick={() => {
          if (typeof window !== 'undefined') {
            window.location.href = `/${lang}/bazaar`;
          }
        }}
      />

      {/* Кнопка «Назад» — фіксована під шапкою з лого, трохи нижче */}
      <button
        type="button"
        onClick={handleBack}
        aria-label={t('common.back')}
        className={`fixed left-4 z-[60] flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${OVERLAY_BACK_BUTTON_TOP_CLASS} ${listingHeaderActionClass}`}
      >
        <ArrowLeft size={20} />
      </button>
      
      {/* Покращений pull-to-refresh індикатор */}
      {isPulling && (
        <div 
          className="fixed left-0 right-0 z-40 flex items-center justify-center pointer-events-none max-lg:top-[calc(var(--app-safe-top)+var(--app-header-extra-top)+2.25rem+0.625rem+0.35rem)] lg:top-[calc(max(env(safe-area-inset-top,0px),2px)+0.5rem+2.25rem+0.625rem+0.35rem)]"
          style={{
            height: `${Math.min(pullDistance * 0.8, 100)}px`,
            opacity: Math.min(pullProgress * 1.2, 1),
            transform: `translateY(${Math.min(pullDistance * 0.4 - 50, 0)}px)`,
            transition: isRefreshing ? 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)' : 'none'
          }}
        >
          <div 
            className="flex flex-col items-center gap-2 px-5 py-3 backdrop-blur-xl rounded-2xl shadow-2xl"
            style={{
              background: 'rgba(211, 241, 167, 0.95)',
              transform: `scale(${Math.min(0.85 + pullProgress * 0.15, 1)}) translateY(${isRefreshing ? '0' : `${-pullDistance * 0.1}px`})`,
              transition: isRefreshing ? 'all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)' : 'transform 0.2s ease-out',
              boxShadow: `0 ${10 + pullProgress * 10}px ${20 + pullProgress * 10}px rgba(0, 0, 0, ${0.1 + pullProgress * 0.05})`,
              border: '1px solid rgba(63, 83, 49, 0.1)'
            }}
          >
            {isRefreshing ? (
              <>
                <div className="relative w-8 h-8">
                  <div className="absolute inset-0 border-3 rounded-full" style={{ borderColor: 'rgba(63, 83, 49, 0.2)' }}></div>
                  <div className="absolute inset-0 border-3 border-t-transparent rounded-full animate-spin" style={{ borderColor: '#3F5331' }}></div>
                </div>
                <span className="text-sm font-semibold" style={{ color: '#3F5331' }}>{t('common.loading')}</span>
              </>
            ) : pullProgress >= 1 ? (
              <>
                <div className="relative w-8 h-8">
                  <div className="absolute inset-0 rounded-full flex items-center justify-center" style={{ background: '#3F5331' }}>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="#3F5331">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                </div>
                <span className="text-sm font-semibold" style={{ color: '#3F5331' }}>{t('common.releaseToRefresh')}</span>
              </>
            ) : (
              <>
                <div 
                  className="relative w-8 h-8"
                  style={{
                    transform: `rotate(${pullProgress * 360}deg)`,
                    transition: 'transform 0.1s ease-out'
                  }}
                >
                  <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none">
                    <circle 
                      cx="12" 
                      cy="12" 
                      r="9" 
                      stroke="rgba(63, 83, 49, 0.2)" 
                      strokeWidth="2.5"
                    />
                    <circle 
                      cx="12" 
                      cy="12" 
                      r="9" 
                      stroke="#3F5331" 
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={`${56.5 * pullProgress} ${56.5 * (1 - pullProgress)}`}
                      className="transition-all duration-200"
                      style={{ transform: 'rotate(-90deg)', transformOrigin: 'center' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="#3F5331" style={{
                      transform: `translateY(${-2 + pullProgress * 2}px)`,
                      opacity: 0.6 + pullProgress * 0.4
                    }}>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                    </svg>
                  </div>
                </div>
                <span 
                  className="text-xs font-medium"
                  style={{
                    color: '#3F5331',
                    opacity: 0.6 + pullProgress * 0.4
                  }}
                >
                  {pullProgress > 0.7 ? t('common.almostReady') : t('common.pullToRefresh')}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Картка товару — на весь екран */}
      <div 
        className={`w-full overflow-hidden ${
          isLight ? 'bg-white lg:bg-transparent' : 'bg-[#000000]'
        }`}
        style={{
          transform: swipeProgress > 0 ? `translateX(${swipeProgress}px)` : 'translateX(0)',
          transition: swipeProgress === 0 ? 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease-out' : 'none',
          opacity: swipeProgress > 0 ? 1 - (swipeProgress / 250) : 1,
          overflow: 'visible'
        }}
      >
        <div className="w-full min-w-0 lg:mx-auto lg:flex lg:max-w-6xl lg:flex-row lg:items-stretch lg:gap-8 xl:gap-10">
        {/* Галерея + схожі товари (колонка зліва на десктопі) */}
        <div className="flex w-full min-w-0 flex-col lg:w-[42%] lg:max-w-xl lg:min-w-[300px] lg:shrink-0 lg:self-stretch">
        <div 
          className="w-full h-[min(58svh,620px)] min-h-[260px] px-0 pb-0 pt-0 lg:flex lg:h-auto lg:min-h-[min(400px,62vh)] lg:max-h-[min(520px,62vh)] lg:items-center lg:justify-center lg:pl-6 lg:pr-2 lg:pt-6 lg:pb-0 xl:pl-8"
          style={{ 
            ...(tg ? { paddingBottom: '0px' } : {})
          }}
        >
          <div className="h-full w-full min-h-[280px] lg:max-h-full lg:min-h-[360px]">
          <ImageGallery
            images={images}
            title={listing.title}
            description={listing.description}
            listingId={listing.id}
            category={listing.category}
            subcategory={listing.subcategory}
            onImageClick={(index) => setSelectedImageIndex(index)}
          />
          </div>
        </div>

        {categoryListings.length > 0 && (
          <SimilarListingsStrip
            listings={categoryListings}
            isLight={isLight}
            onSelect={onSelectListing}
            onSeeMore={handleOpenCategory}
            tg={tg}
          />
        )}
        </div>

        {/* Контент */}
        <div 
          className={`min-w-0 flex-1 px-4 pb-6 lg:pl-4 lg:pr-10 lg:pb-10 lg:pt-8 xl:pr-12 ${tg ? 'max-lg:pt-3' : 'max-lg:pt-4'}`}
        >
            {/* Ціна + дії */}
            <div className="mt-1 mb-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                {(() => {
                  const isNegotiable = listing.price === t('common.negotiable') || listing.price === 'Договірна' || listing.price === 'Договорная';
                  const isFree = listing.isFree;
                  const showPrev =
                    !!listing.previousPrice &&
                    isPriceChangeFresh(listing.priceChangedAt) &&
                    listing.previousPrice !== listing.price;
                  const prevEl = showPrev ? (
                    <span
                      className={`mr-2 text-lg font-medium line-through opacity-60 ${
                        isLight ? 'text-gray-500' : 'text-white/50'
                      }`}
                    >
                      {listing.previousPrice === 'Free' || listing.previousPrice === t('common.free')
                        ? t('common.free')
                        : `${listing.previousPrice}${getCurrencySymbol(listing.currency)}`}
                    </span>
                  ) : null;
                  
                  const priceColor = isLight ? BRAND_GREEN_PRICE_ON_LIGHT : BRAND_GREEN_ON_DARK;
                  if (isFree) {
                    return (
                      <div className="text-3xl font-bold mb-1" style={{ color: priceColor }}>
                        {prevEl}
                        {t('common.free')}
                      </div>
                    );
                  }
                  
                  if (isNegotiable) {
                    return (
                      <div className="text-3xl font-bold mb-1" style={{ color: priceColor }}>
                        {prevEl}
                        {t('common.negotiable')}
                      </div>
                    );
                  }
                  
                  return (
                    <>
                      {prevEl}
                      <div className="text-3xl font-bold mb-1" style={{ color: priceColor }}>
                        {listing.price}
                      </div>
                      {listing.currency && (
                        <span className="text-3xl font-bold" style={{ color: priceColor }}>{getCurrencySymbol(listing.currency)}</span>
                      )}
                    </>
                  );
                })()}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowShareModal(true);
                      tg?.HapticFeedback.impactOccurred('light');
                    }}
                    aria-label={t('common.share')}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                      isLight
                        ? 'border-gray-300 text-gray-900 hover:bg-gray-100'
                        : 'border-white/30 text-white hover:bg-white/10'
                    }`}
                  >
                    <Share2 size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const delta = isFavorite ? -1 : 1;
                      favoriteCountDeltaRef.current += delta;
                      setListing((prev) => ({
                        ...prev,
                        favoritesCount: Math.max(0, (prev.favoritesCount ?? 0) + delta),
                      }));
                      onToggleFavorite(listing.id);
                      tg?.HapticFeedback.impactOccurred('light');
                    }}
                    aria-label={t('listing.favoritesLabel')}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                      isLight
                        ? 'border-gray-300 text-gray-900 hover:bg-gray-100'
                        : 'border-white/30 text-white hover:bg-white/10'
                    }`}
                  >
                    <Heart
                      size={18}
                      className={isFavorite ? 'text-red-500' : ''}
                      fill={isFavorite ? 'currentColor' : 'none'}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCategory}
                    aria-label={t('common.more')}
                    title={t('common.more')}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                      isLight
                        ? 'border-gray-300 text-gray-900 hover:bg-gray-100'
                        : 'border-white/30 text-white hover:bg-white/10'
                    }`}
                  >
                    <LayoutGrid size={17} />
                  </button>
                </div>
              </div>
            </div>

        {/* Заголовок */}
        <h1 className={`mb-1 text-xl font-semibold tracking-tight lg:text-2xl ${isLight ? 'text-gray-900' : 'text-white'}`}>
          {listing.title}
        </h1>
        {categoryLabel && (
          <div className={`mb-3 text-sm ${ac.mutedText}`}>
            {categoryLabel}
          </div>
        )}

        {/* Статистика */}
        <div className={`mb-6 space-y-2 text-sm ${ac.mutedText}`}>
          {shouldShowListingFavorites(shownViews, shownFavorites) && (
            <div className="flex items-center gap-2 tabular-nums" title={t('listing.favoritesLabel')}>
              <Heart size={16} className={`flex-shrink-0 ${ac.mutedText}`} strokeWidth={2} />
              <span>{shownFavorites}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <MapPin size={16} className={`flex-shrink-0 ${ac.mutedText}`} />
            <span>{listing.location}</span>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-1">
              <Clock size={16} className={`shrink-0 ${ac.mutedText}`} />
              <span className="truncate">{t('listing.created')}: {formattedTime}</span>
            </div>
            {shouldShowListingViews(shownViews) && (
              <div className="flex shrink-0 items-center gap-2 tabular-nums" title={t('listing.viewsLabel')}>
                <Eye size={16} className={`shrink-0 ${ac.mutedText}`} />
                <span>{shownViews}</span>
              </div>
            )}
          </div>
        </div>

        {/* Стан товару */}
        {listing.condition && (
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <span className={`text-sm font-medium ${ac.mutedText}`}>{t('listing.condition.label')}:</span>
              <span
                className={`px-2.5 py-1 text-xs font-semibold rounded ${
                  isLight ? 'bg-gray-200 text-gray-800' : 'bg-[#2A2A2A] text-white'
                }`}
              >
                {listing.condition === 'new' ? t('listing.condition.new') : t('listing.condition.used')}
              </span>
            </div>
          </div>
        )}

        {/* Опис */}
        <div
          className={`mb-6 min-w-0 rounded-2xl p-4 sm:p-5 ${
            isLight ? 'bg-gray-50' : ''
          }`}
          style={{ background: isLight ? undefined : '#1C1C1C' }}
        >
          <h2 className={`font-semibold mb-3 text-base sm:text-lg ${isLight ? 'text-gray-900' : 'text-white'}`}>
            {t('listing.description')}
          </h2>
          <div
            className={`max-w-prose whitespace-pre-line text-[15px] leading-[1.65] sm:text-base sm:leading-relaxed [overflow-wrap:anywhere] [word-break:break-word] ${
              isLight ? 'text-gray-800' : 'text-white/95'
            }`}
          >
            {displayDescription.trim() ? (
              descriptionWithLinks(displayDescription)
            ) : (
              <p className={`italic ${isLight ? 'text-gray-500' : 'text-white/50'}`}>
                {t('listing.noDescription') || 'Опис відсутній'}
              </p>
            )}
          </div>
        </div>

        {/* Дата публікації */}
        {(listing.publishedAt || listing.createdAt) && (
          <div className={`mb-6 text-sm ${ac.mutedText}`}>
            <span>
              {t('listing.publishedDate')}:{' '}
              {formatPublicationDate(
                getListingDisplayDate(listing) ?? listing.createdAt ?? '',
                language
              )}
            </span>
          </div>
        )}

        {/* Інформація про рекламу для своїх оголошень */}
        {isOwnListing && listing.promotionType && listing.promotionEnds && new Date(listing.promotionEnds) > new Date() && (
          <div className="mb-6 flex items-center gap-2 text-sm">
            <span className={ac.mutedText}>{t('sales.promotion')}:</span>
            <div className="flex items-center gap-2 flex-wrap">
              {listing.promotionType.split(',').map((promoType: string) => {
                const trimmedType = promoType.trim();
                if (trimmedType === 'vip') {
                  return (
                    <div
                      key="vip"
                      className={`px-2.5 py-1 text-xs font-bold rounded whitespace-nowrap 'bg-[#C8E6A0] text-[#1a1a1a]'`}
                    >
                      VIP
                    </div>
                  );
                }
                if (trimmedType === 'top_category') {
                  return (
                    <div
                      key="top"
                      className={`px-2.5 py-1 text-xs font-bold rounded whitespace-nowrap 'bg-[#C8E6A0] text-[#1a1a1a]'`}
                    >
                      TOP
                    </div>
                  );
                }
                if (trimmedType === 'highlighted') {
                  return (
                    <span key="highlighted" className={`font-semibold ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}>{t('promotions.highlighted')}</span>
                  );
                }
                return null;
              })}
            </div>
          </div>
        )}

        {isOwnListing &&
          listing.status === 'active' &&
          isTelegramEnv &&
          !isSeoListingRoute &&
          viewerTelegramIdStr && (
            <div className="mb-6">
              <ListingAutoRenewSection
                listingId={listing.id}
                serverAutoRenew={listing.autoRenew}
                viewerTelegramId={viewerTelegramIdStr}
                isLight={isLight}
                showToast={showToast}
                onPersistSuccess={persistAutoRenewToParent}
                tg={tg}
              />
            </div>
          )}

        {/* Продавець */}
        {listing.profileType === 'business' && listing.businessSeller && onViewSellerProfile ? (
          <BusinessSellerBlock
            business={listing.businessSeller}
            tg={tg}
            onViewProfile={() =>
              onViewSellerProfile(
                listing.businessSeller!.sellerTelegramId,
                listing.businessSeller!.businessName,
                listing.businessSeller!.logo || listing.seller.avatar,
                listing.businessSeller!.sellerUsername || undefined,
                listing.businessSeller!.phone || listing.seller.phone || undefined,
                'business',
              )
            }
          />
        ) : (
        <div
          className={`mb-6 rounded-2xl p-4 ${
            isLight ? 'bg-gray-50/90' : 'bg-[#141414]'
          }`}
        >
          <h2 className={`font-semibold mb-4 ${isLight ? 'text-gray-900' : 'text-white'}`}>{t('listing.seller')}</h2>
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 rounded-full overflow-hidden flex-shrink-0 relative bg-white">
              {listing.seller.avatar && (listing.seller.avatar.startsWith('/') || listing.seller.avatar.startsWith('http')) ? (
                <>
                  <div className="absolute inset-0 animate-pulse bg-gray-200" />
                  <img 
                    src={(() => {
                      if (listing.seller.avatar?.startsWith('http')) return listing.seller.avatar;
                      const cleanPath = listing.seller.avatar?.split('?')[0] || listing.seller.avatar;
                      const pathWithoutSlash = cleanPath?.startsWith('/') ? cleanPath.slice(1) : cleanPath;
                      return pathWithoutSlash ? `/api/images/${pathWithoutSlash}` : '';
                    })()}
                    alt={listing.seller.name}
                    className="w-full h-full object-cover relative z-10"
                    loading="eager"
                    decoding="async"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                      const parent = target.parentElement;
                      if (parent) {
                        const placeholder = parent.querySelector('.avatar-placeholder');
                        if (placeholder) {
                          placeholder.classList.remove('hidden');
                        }
                      }
                    }}
                  />
                  <div className="hidden avatar-placeholder w-full h-full flex items-center justify-center bg-white text-xl font-bold relative z-10 text-gray-700">
                    {listing.seller.name.charAt(0).toUpperCase()}
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-white text-xl font-bold text-gray-700">
                  {listing.seller.name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="flex-1">
              <p className={`font-semibold text-lg mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>{listing.seller.name}</p>
              {contactUsernameForDisplay && (
                isOwnListing ? (
                  <p className={`text-sm mb-1 ${ac.mutedText}`}>@{contactUsernameForDisplay}</p>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleContactSeller();
                    }}
                    className={`text-sm mb-1 text-left underline-offset-2 hover:underline ${ac.mutedText}`}
                  >
                    @{contactUsernameForDisplay}
                  </button>
                )
              )}
            </div>
          </div>
          {parserOriginalPostUrl && isParserAggregatorSeller && !isOwnListing ? (
            <button
              type="button"
              onClick={() => {
                openTelegramDeepLink(parserOriginalPostUrl, tg ?? undefined);
                tg?.HapticFeedback?.impactOccurred('light');
              }}
              className={`w-full rounded-xl px-4 py-3 font-medium transition-colors flex items-center justify-center gap-2 ${
                isLight
                  ? 'bg-gray-100 text-gray-900 hover:bg-gray-200/80'
                  : 'bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              <MessageCircle size={18} />
              {t('listing.originalPost')}
            </button>
          ) : null}
          {onViewSellerProfile &&
            listing.seller.telegramId &&
            !isOwnListing &&
            !isParserAggregatorSeller && (
            <button 
              onClick={() => {
                onViewSellerProfile(
                  listing.seller.telegramId!, 
                  listing.seller.name, 
                  listing.seller.avatar,
                  sellerUsername || undefined,
                  sellerPhone || undefined,
                  listing.profileType === 'business' ? 'business' : 'personal',
                );
                tg?.HapticFeedback.impactOccurred('light');
              }}
              className={`w-full rounded-xl px-4 py-3 font-medium transition-colors flex items-center justify-center gap-2 ${
                isLight
                  ? 'bg-gray-100 text-gray-900 hover:bg-gray-200/80'
                  : 'bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              <User size={18} />
              {t('listing.viewSellerProfile')}
            </button>
          )}
        </div>
        )}

        </div>
        </div>

        {/* Інші оголошення продавця — під блоком галерея+контент (не в одному flex-ряду) */}
        {sellerListings.length > 0 && (
          <div
            className="w-full min-w-0 px-4 pb-4 pt-10 lg:px-6 lg:pb-6 lg:pt-12"
            style={{ overflow: 'visible' }}
          >
            <h2 className={`mb-4 text-lg font-semibold lg:text-xl ${isLight ? 'text-gray-900' : 'text-white'}`}>
              {t('listing.otherSellerListings')}
            </h2>
            <div
              className="scrollbar-hide w-full max-w-full overflow-x-auto pb-2"
              style={{ WebkitOverflowScrolling: 'touch', overflowY: 'visible' }}
            >
              <div className="flex gap-3 pr-1" style={{ minWidth: 'max-content' }}>
                {sellerListings.map((sellerListing) => (
                  <div key={sellerListing.id} className="w-[48vw] max-w-[240px] flex-shrink-0 lg:w-56 lg:max-w-[240px]" style={{ overflow: 'visible' }}>
                    <ListingCard
                      listing={sellerListing}
                      layout="stacked"
                      isFavorite={favorites.has(sellerListing.id)}
                      onSelect={(l) => {
                        if (onSelectListing) {
                          onSelectListing(l);
                        }
                      }}
                      onToggleFavorite={onToggleFavorite}
                      tg={tg}
                    />
                  </div>
                ))}
                <div className="w-2 min-w-[0.5rem] flex-shrink-0 shrink-0" aria-hidden />
              </div>
            </div>
          </div>
        )}

        {/* Старий блок «Схожі товари» (великі ListingCard) — залишено для можливого повернення
        {categoryListings.length > 0 && (
          <div
            className="w-full min-w-0 px-4 pb-8 pt-10 lg:px-6 lg:pb-10 lg:pt-12"
            style={{ overflow: 'visible' }}
          >
            <h2 className={`mb-4 text-lg font-semibold lg:text-xl ${isLight ? 'text-gray-900' : 'text-white'}`}>
              {t('listing.similarListings')}
            </h2>
            <div
              className="scrollbar-hide w-full max-w-full overflow-x-auto pb-2"
              style={{ WebkitOverflowScrolling: 'touch', overflowY: 'visible' }}
            >
              <div className="flex gap-3 pr-1" style={{ minWidth: 'max-content' }}>
                {categoryListings.map((categoryListing) => (
                  <div key={categoryListing.id} className="w-[48vw] max-w-[240px] flex-shrink-0 lg:w-56 lg:max-w-[240px]" style={{ overflow: 'visible' }}>
                    <ListingCard
                      listing={categoryListing}
                      layout="stacked"
                      isFavorite={favorites.has(categoryListing.id)}
                      onSelect={(l) => {
                        if (onSelectListing) {
                          onSelectListing(l);
                        }
                      }}
                      onToggleFavorite={onToggleFavorite}
                      tg={tg}
                    />
                  </div>
                ))}
                <div className="w-2 min-w-[0.5rem] flex-shrink-0 shrink-0" aria-hidden />
              </div>
            </div>
          </div>
        )}
        */}
      </div>


      {/* Нижня панель з кнопкою — ховаємо під час поширення, щоб не накладалось */}
      <div
        className={`fixed bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] left-0 right-0 z-[50] mx-auto max-w-2xl space-y-3 px-4 py-2 lg:max-w-5xl lg:px-6 xl:max-w-6xl xl:px-8 ${
          showDistributeModal ? 'invisible pointer-events-none' : ''
        }`}
        style={{ pointerEvents: showDistributeModal ? 'none' : 'auto' }}
        aria-hidden={showDistributeModal}
      >
        {isGuestBrowserView && (
          <div
            className={`rounded-xl px-3 py-2.5 text-center text-xs leading-relaxed shadow-sm ${
              isLight
                ? 'bg-gray-50 text-gray-700 ring-1 ring-gray-900/[0.05]'
                : 'bg-white/10 text-white/80'
            }`}
          >
            {guestListingCopy.viewHint}
          </div>
        )}
        {isGuestBrowserView ? (
          <a
            href="https://t.me/TradeGroundBot?start=linktowatch_12"
            className={guestTelegramCtaClass}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={18} className="shrink-0" aria-hidden />
            <span className="leading-none">
              {guestListingCopy.openInTelegramBot}
            </span>
          </a>
        ) : isTelegramEnv ? (
          <>
            {canDistributeOwnListing ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowDistributeModal(true);
                  tg?.HapticFeedback.impactOccurred('light');
                }}
                className={`w-full rounded-2xl py-3.5 font-montserrat text-base font-semibold transition-colors flex cursor-pointer items-center justify-center gap-2 ${listingDistributeCtaClass}`}
              >
                <Send size={22} />
                {t('sales.distribute')}
              </button>
            ) : null}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleContactSeller();
              }}
              className={`w-full rounded-2xl py-4 font-montserrat text-xl font-semibold transition-colors flex cursor-pointer items-center justify-center gap-2 ${listingPrimaryCtaClass}`}
            >
              {isOwnListing ? (
                <>
                  <TrendingUp size={24} />
                  {t('sales.promote')}
                </>
              ) : (
                <>
                  <MessageCircle size={24} />
                  {t('common.write')}
                </>
              )}
            </button>
          </>
        ) : null}
      </div>

      {canDistributeOwnListing ? (
        <DistributeListingModal
          isOpen={showDistributeModal}
          onClose={() => setShowDistributeModal(false)}
          listing={listing}
          telegramId={viewerTelegramIdStr}
          tg={tg}
          showToast={showToast}
          onOpenListing={() => {
            // Картка вже відкрита — ховаємо модалку; resume підхопить кнопку нижче
            setShowDistributeModal(false);
          }}
        />
      ) : null}

      {canDistributeOwnListing && !showDistributeModal && distributeResumeReady ? (
        <div className="fixed left-0 right-0 z-[60] px-4 pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom,0px)+11.5rem)' }}>
          <button
            type="button"
            onClick={() => {
              setShowDistributeModal(true);
              setDistributeResumeReady(false);
              tg?.HapticFeedback?.impactOccurred('light');
            }}
            className={`pointer-events-auto mx-auto flex w-full max-w-lg items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold shadow-lg ${listingDistributeCtaClass}`}
          >
            <Send size={18} />
            {t('distribute.resumeCta')}
          </button>
        </div>
      ) : null}

      {/* Модальне вікно поділу */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        shareLink={getListingShareLink(listing.id)}
        shareText={(() => {
          const isNegotiable = listing.price === t('common.negotiable') || listing.price === 'Договірна' || listing.price === 'Договорная';
          const priceText = listing.isFree 
            ? t('common.free') 
            : (isNegotiable 
              ? t('common.negotiable') 
              : `${listing.price}${listing.currency ? getCurrencySymbol(listing.currency) : '€'}`);
          return `📦 ${listing.title} - ${priceText} в Trade Ground Marketplace`;
        })()}
        telegramTitle={listing.title}
        telegramDescription={telegramShareDescription}
        telegramImageUrl={telegramShareImageUrl || undefined}
        tg={tg}
      />

      {/* Модальне вікно реклами/апгрейду — передаємо поточну рекламу тільки якщо вона ще активна, щоб можна було купити знову після закінчення */}
      {showPromotionModal && (
        <PromotionModal
          isOpen={showPromotionModal}
          onClose={() => setShowPromotionModal(false)}
          listingId={listing.id}
          listingProfileType={listing.profileType === 'business' ? 'business' : 'personal'}
          currentPromotion={listing.promotionEnds && new Date(listing.promotionEnds) > new Date() ? listing.promotionType : null}
          promotionEnds={listing.promotionEnds && new Date(listing.promotionEnds) > new Date() ? listing.promotionEnds : null}
          telegramId={String(currentUser?.id || profile?.telegramId || '')}
          // Тут користувач явно натискає «Рекламувати» — кнопка «Опублікувати без реклами» не потрібна
          showSkipButton={false}
          onSelectPromotion={(promotionType) => {
            if (promotionType) {
              // Користувач вибрав рекламу - зберігаємо і відкриваємо PaymentSummaryModal
              setSelectedPromotionType(promotionType);
              setShowPromotionModal(false);
              setShowPaymentSummaryModal(true);
              fetchUserBalance(); // Оновлюємо баланс перед показом PaymentSummaryModal
            } else {
              // Користувач пропустив рекламу - просто закриваємо
              setShowPromotionModal(false);
            }
          }}
        />
      )}

      {/* Модальне вікно підтвердження оплати */}
      {selectedPromotionType && (
        <PaymentSummaryModal
          isOpen={showPaymentSummaryModal}
          onClose={() => {
            setShowPaymentSummaryModal(false);
            setSelectedPromotionType(null);
          }}
          onConfirm={handlePaymentConfirm}
          promotionType={selectedPromotionType}
          listingId={listing.id}
          listingProfileType={listing.profileType === 'business' ? 'business' : 'personal'}
          userBalance={userBalance}
          telegramId={String(currentUser?.id || profile?.telegramId || '')}
          tg={tg}
        />
      )}

      {/* Модальне вікно перегляду фото */}
      {selectedImageIndex !== null && images[selectedImageIndex] && (
        <ImageViewModal
          isOpen={selectedImageIndex !== null}
          images={images.map((img) => buildListingImageUrl(img))}
          initialIndex={selectedImageIndex}
          alt={`${listing.title}`}
          onClose={() => setSelectedImageIndex(null)}
        />
      )}

      {/* Підтвердження відмітки як продане */}
      <ConfirmModal
        isOpen={showMarkSoldConfirm}
        onClose={() => setShowMarkSoldConfirm(false)}
        onConfirm={async () => {
          try {
            // Перевіряємо статус модерації перед позначенням як продане
            if (listing.status === 'pending_moderation') {
              showToast(t('editListing.cannotEditOnModeration') || 'Не можна позначати як продане під час модерації', 'error');
              setShowMarkSoldConfirm(false);
              return;
            }
            if (listing.status === 'rejected') {
              showToast(t('editListing.cannotMarkSoldRejected') || 'Не можна позначати як продане відхилене оголошення', 'error');
              setShowMarkSoldConfirm(false);
              return;
            }

            const userTelegramId = currentUser?.id || profile?.telegramId;
            if (!userTelegramId) {
              showToast(t('editListing.updateError'), 'error');
              return;
            }

            const formData = new FormData();
            formData.append('title', listing.title);
            formData.append('description', listing.description);
            formData.append('price', listing.isFree ? '0' : listing.price);
            formData.append('isFree', listing.isFree ? 'true' : 'false');
            formData.append('category', listing.category);
            if (listing.subcategory) {
              formData.append('subcategory', listing.subcategory);
            }
            formData.append('location', listing.location);
            formData.append('condition', listing.condition || '');
            formData.append('telegramId', userTelegramId.toString());
            formData.append('status', 'sold');

            const response = await fetch(`/api/listings/${listing.id}/update`, {
              method: 'PUT',
              body: formData,
            });

            if (response.ok) {
              showToast(t('editListing.listingMarkedSold'), 'success');
              tg?.HapticFeedback.notificationOccurred('success');
              setShowMarkSoldConfirm(false);
              // Оновлюємо сторінку
              router.refresh();
              // Закриваємо детальний перегляд
              onClose();
            } else {
              showToast(t('editListing.updateError'), 'error');
            }
          } catch (error) {
            console.error('Error marking listing as sold:', error);
            showToast(t('editListing.updateError'), 'error');
          }
        }}
        title={t('editListing.markAsSold')}
        message={t('editListing.confirmMarkSold')}
        confirmText={t('editListing.markAsSold')}
        cancelText={t('common.cancel')}
        confirmButtonClass="bg-green-500 hover:bg-green-600"
        tg={tg}
      />

      {/* Модальне вікно телефону */}
      {sellerPhone && (
        <PhoneModal
          isOpen={showPhoneModal}
          onClose={() => setShowPhoneModal(false)}
          phoneNumber={sellerPhone}
          tg={tg}
        />
      )}

      {/* Toast сповіщення */}
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </div>
  );
};

