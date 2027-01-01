import { Plus, UserPlus, Package, Edit2, Trash2, Check, X, Share2, HelpCircle, Shield, ChevronRight, Filter, ChevronDown, Wallet, Megaphone, MessageCircle, Gift, Bell, Globe } from 'lucide-react';
import { NavIcon } from '@/components/layout/NavIcon';
import { ImageViewModal } from '@/components/modals/ImageViewModal';
import { TelegramWebApp } from '@/types/telegram';
import { useUser } from '@/features/user/hooks/useUser';
import { ListingCard } from '@/components/listing/ListingCard';
import { ProfileListingCard } from '@/components/listing/ProfileListingCard';
import { EditProfileModal } from '@/components/modals/EditProfileModal';
import { ShareModal } from '@/components/modals/ShareModal';
import { ReferralModal } from '@/components/modals/ReferralModal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { TopUpBalanceModal } from '@/components/modals/TopUpBalanceModal';
import dynamic from 'next/dynamic';
import { Listing, Category } from '@/types';
import { useState, useEffect, useRef, useMemo } from 'react';
import { getCategories } from '@/constants/categories';
import { SUPPORT_MANAGER_URL } from '@/constants/support';
import { useToast } from '@/features/ui/hooks/useToast';
import { Toast } from '@/components/ui/Toast';
import { useLongPress } from '@/features/ui/hooks/useLongPress';
import { getAvatarColor } from '@/utils/avatarColors';
import { getResolvedImageUrl } from '@/utils/imageUtils';
import { getBotBaseUrl, getBotStartLink } from '@/utils/botLinks';
import { getProfileShareLink } from '@/utils/botLinks';
import { getFavoritesFromStorage } from '@/utils/favorites';
import { invalidateCache } from '@/utils/cache';
import { resolvePaymentTelegramId } from '@/utils/paymentTelegramId';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getAppearanceClasses } from '@/utils/appearanceClasses';
import { useRouter, useParams } from 'next/navigation';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { CategoryIcon } from '@/components/listing/CategoryIcon';
import { BusinessPromoCard } from '@/components/business/BusinessPromoCard';
import { BusinessSuspendedCard } from '@/components/business/BusinessSuspendedCard';
import type { ProfileViewMode } from '@/components/business/ProfileModeSwitcher';
import { ProfileModeSwitcherRich } from '@/components/business/ProfileModeSwitcherRich';
import { useProfileViewMode } from '@/contexts/ProfileViewModeContext';
import {
  BusinessOwnerProfileView,
  type BusinessListingTab,
  type BusinessProfileData,
} from '@/components/business/BusinessOwnerProfileView';
import { BusinessSubscriptionSheet } from '@/components/business/BusinessSubscriptionSheet';
import { BusinessStatsSheet } from '@/components/business/BusinessStatsSheet';
import { EMPTY_BUSINESS_PROFILE_STATS } from '@/lib/businessProfileConstants';
import { resolveBusinessCabinetState } from '@/lib/businessCabinetState';

const EditListingModal = dynamic(
  () => import('@/components/modals/EditListingModal').then((m) => ({ default: m.EditListingModal })),
  { ssr: false }
);
// Динамічний імпорт PromotionModal, PaymentSummaryModal та ReactivateListingFlow
const PromotionModal = dynamic(() => import('@/components/modals/PromotionModal'), {
  ssr: false,
});
const PaymentSummaryModal = dynamic(() => import('@/components/modals/PaymentSummaryModal').then(mod => ({ default: mod.PaymentSummaryModal })), {
  ssr: false,
});
const ReactivateListingFlow = dynamic(() => import('@/components/listing/ReactivateListingFlow'), {
  ssr: false,
});
const DistributeListingModal = dynamic(
  () =>
    import('@/components/modals/DistributeListingModal').then((m) => ({
      default: m.DistributeListingModal,
    })),
  { ssr: false }
);
const BusinessProfileFlow = dynamic(() => import('@/components/business/BusinessProfileFlow'), { ssr: false });
const BusinessSettingsFlow = dynamic(() => import('@/components/business/BusinessSettingsFlow'), { ssr: false });

interface ProfileTabProps {
  tg: TelegramWebApp | null;
  onSelectListing?: (listing: Listing) => void;
  onCreateListing?: () => void;
  onEditModalChange?: (isOpen: boolean) => void;
  /** Обране з батьківської сторінки (localStorage + API) — для коректного відображення isFavorite та лайків */
  favorites?: Set<number>;
  onToggleFavorite?: (listingId: number) => void;
  /** Відкрити публічний Business-профіль (як бачить покупець) */
  onPreviewBusinessProfile?: (payload: {
    telegramId: string;
    name: string;
    avatar: string;
    username?: string;
    phone?: string;
  }) => void;
}

export const ProfileTab = ({ tg, onSelectListing, onCreateListing, onEditModalChange, favorites: favoritesProp, onToggleFavorite, onPreviewBusinessProfile }: ProfileTabProps) => {
  const { t, language } = useLanguage();
  const { isLight } = useTheme();
  const ac = getAppearanceClasses(isLight);
  const categories = getCategories(t);
  const router = useRouter();
  const params = useParams();
  const lang = (params?.lang as string) || 'uk';
  const { profile, dashboardStats, loading, refetch, refetchStats } = useUser();
  const { mode: profileViewMode, setMode: setProfileViewMode, refreshBusinessStatus } = useProfileViewMode();
  const [userListings, setUserListings] = useState<Listing[]>([]);
  const [favoritesLocal, setFavoritesLocal] = useState<Set<number>>(new Set());
  const favorites = favoritesProp ?? favoritesLocal;
  const setFavorites = favoritesProp !== undefined ? (() => {}) : setFavoritesLocal;
  // Якщо батьківський компонент не передав favorites — завантажуємо з localStorage
  useEffect(() => {
    if (favoritesProp === undefined && typeof window !== 'undefined') {
      setFavoritesLocal(getFavoritesFromStorage());
    }
  }, [favoritesProp]);

  const pendingBusinessDeepLinkRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Не відкриваємо create одразу: спочатку дізнаємось, чи вже є Business-профіль.
    if (sessionStorage.getItem('openBusinessFlow') === '1') {
      pendingBusinessDeepLinkRef.current = true;
    }
    if (sessionStorage.getItem('openReferralModal') === '1') {
      sessionStorage.removeItem('openReferralModal');
      setShowReferralModal(true);
    }
  }, []);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [isSavingListing, setIsSavingListing] = useState(false);
  
  // Повідомляємо батьківський компонент про зміну стану модального вікна
  useEffect(() => {
    onEditModalChange?.(!!editingListing);
  }, [editingListing, onEditModalChange]);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [showPromotionModal, setShowPromotionModal] = useState(false);
  const [showDistributeModal, setShowDistributeModal] = useState(false);
  const [selectedListingForDistribute, setSelectedListingForDistribute] = useState<Listing | null>(null);
  const didAutoResumeDistributeRef = useRef(false);

  // Після картки товару ProfileTab розмонтовується — при поверненні відновлюємо «Розповсюдити»
  useEffect(() => {
    const onListingClosed = () => {
      try {
        const raw = sessionStorage.getItem('ayn:distribute-resume');
        if (!raw) return;
        const parsed = JSON.parse(raw) as { listingId?: number };
        if (!parsed?.listingId) return;
        const match =
          selectedListingForDistribute?.id === parsed.listingId
            ? selectedListingForDistribute
            : userListings.find((l) => l.id === parsed.listingId) || null;
        if (!match) return;
        setSelectedListingForDistribute(match);
        setShowDistributeModal(true);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('ayn:listing-closed', onListingClosed);
    return () => window.removeEventListener('ayn:listing-closed', onListingClosed);
  }, [selectedListingForDistribute, userListings]);

  useEffect(() => {
    if (didAutoResumeDistributeRef.current || userListings.length === 0) return;
    try {
      const raw = sessionStorage.getItem('ayn:distribute-resume');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { listingId?: number };
      if (!parsed?.listingId) return;
      const match = userListings.find((l) => l.id === parsed.listingId);
      if (!match) return;
      didAutoResumeDistributeRef.current = true;
      setSelectedListingForDistribute(match);
      setShowDistributeModal(true);
    } catch {
      /* ignore */
    }
  }, [userListings]);
  const [showPaymentSummaryModal, setShowPaymentSummaryModal] = useState(false);
  const [selectedListingForPromotion, setSelectedListingForPromotion] = useState<Listing | null>(null);
  const [selectedPromotionType, setSelectedPromotionType] = useState<string | null>(null);
  const [userBalance, setUserBalance] = useState<number>(0);
  // Звідки відкрито модалку реклами: 'auto' (система запропонувала) або 'manual' (користувач натиснув «Рекламувати»)
  const [promotionOpenSource, setPromotionOpenSource] = useState<'auto' | 'manual' | null>(null);
  const [showReactivateFlow, setShowReactivateFlow] = useState(false);
  const [selectedListingForReactivation, setSelectedListingForReactivation] = useState<number | null>(null);
  const [showBusinessFlow, setShowBusinessFlow] = useState(false);
  const [showBusinessSettings, setShowBusinessSettings] = useState(false);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfileData | null>(null);
  const [isBusinessActive, setIsBusinessActive] = useState(false);
  const [hasBusinessProfile, setHasBusinessProfile] = useState(false);
  const [isBusinessSuspended, setIsBusinessSuspended] = useState(false);
  const [businessRenewMode, setBusinessRenewMode] = useState(false);
  const [businessPlanPickerMode, setBusinessPlanPickerMode] = useState(false);
  const [businessEditMode, setBusinessEditMode] = useState(false);
  const [businessStats, setBusinessStats] = useState<{
    followersCount: number;
    profileViews: number;
    listingViews: number;
    contactClicks: number;
    activeListings: number;
    totalListings: number;
    pendingListings: number;
    inactiveListings: number;
    favoritesTotal: number;
  } | null>(null);
  const [businessListingTab, setBusinessListingTab] = useState<BusinessListingTab>('active');
  const [listingsLoading, setListingsLoading] = useState(false);
  const [showBusinessSubscriptionSheet, setShowBusinessSubscriptionSheet] = useState(false);
  const [showBusinessStatsSheet, setShowBusinessStatsSheet] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
    confirmButtonClass?: string;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });
  const { toast, showToast, hideToast } = useToast();

  const avatarLongPress = useLongPress({
    onLongPress: () => {
      const photo =
        profileViewMode === 'business' && hasBusinessProfile && businessProfile
          ? businessProfile?.logo
          : profile?.avatar;
      if (photo) {
        setShowAvatarModal(true);
        tg?.HapticFeedback.impactOccurred('medium');
      }
    },
    delay: 500,
  });
  const [hasMore, setHasMore] = useState(false);
  const [listingsOffset, setListingsOffset] = useState(0);
  const [totalListings, setTotalListings] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [pendingStatus, setPendingStatus] = useState<string>('all');
  const [pendingCategory, setPendingCategory] = useState<string>('all');
  const [isStatusFilterOpen, setIsStatusFilterOpen] = useState(false);
  const [isCategoryFilterOpen, setIsCategoryFilterOpen] = useState(false);
  
  // Синхронізуємо pendingStatus та pendingCategory з selectedStatus та selectedCategory
  useEffect(() => {
    if (!isStatusFilterOpen) {
      setPendingStatus(selectedStatus);
    }
  }, [selectedStatus, isStatusFilterOpen]);
  
  useEffect(() => {
    if (!isCategoryFilterOpen) {
      setPendingCategory(selectedCategory);
    }
  }, [selectedCategory, isCategoryFilterOpen]);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const categoryFilterRef = useRef<HTMLButtonElement>(null);
  const [statusMenuPosition, setStatusMenuPosition] = useState({ top: 0, left: 0, width: 0 });
  const [categoryMenuPosition, setCategoryMenuPosition] = useState({ top: 0, left: 0, width: 0 });

  // Оновлюємо позиції меню при відкритті
  useEffect(() => {
    if (isStatusFilterOpen && statusFilterRef.current) {
      const rect = statusFilterRef.current.getBoundingClientRect();
      setStatusMenuPosition({
        top: rect.bottom,
        left: rect.left,
        width: rect.width
      });
    }
  }, [isStatusFilterOpen]);

  useEffect(() => {
    if (isCategoryFilterOpen && categoryFilterRef.current) {
      const rect = categoryFilterRef.current.getBoundingClientRect();
      setCategoryMenuPosition({
        top: rect.bottom,
        left: rect.left,
        width: rect.width
      });
    }
  }, [isCategoryFilterOpen]);

  // Закриваємо dropdown при кліку поза ним
  useEffect(() => {
    if (!isStatusFilterOpen && !isCategoryFilterOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (statusFilterRef.current && !statusFilterRef.current.contains(target)) {
        const statusMenu = document.getElementById('status-filter-menu');
        if (statusMenu && !statusMenu.contains(target)) {
          setPendingStatus(selectedStatus);
          setIsStatusFilterOpen(false);
        }
      }
      if (categoryFilterRef.current && !categoryFilterRef.current.contains(target)) {
        const categoryMenu = document.getElementById('category-filter-menu');
        if (categoryMenu && !categoryMenu.contains(target)) {
          setPendingCategory(selectedCategory);
          setIsCategoryFilterOpen(false);
        }
      }
    };

    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside as any);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside as any);
    };
  }, [isStatusFilterOpen, isCategoryFilterOpen]);

  // Перевірка параметра payment=success після оплати карткою
  useEffect(() => {
    if (typeof window === 'undefined' || !profile?.telegramId) return;
    
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get('payment');
    
    if (paymentStatus === 'success') {
      // Показуємо повідомлення про модерацію
      setTimeout(() => {
        showToast(
          t('payments.paymentSuccessModeration') || 'Оплата успішна! Оголошення відправлено на модерацію.',
          'success'
        );
        tg?.HapticFeedback.notificationOccurred('success');
      }, 500);
      
      // Видаляємо параметр з URL
      urlParams.delete('payment');
      const newUrl = window.location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '');
      window.history.replaceState({}, '', newUrl);
      
      // Оновлюємо список оголошень
      setTimeout(() => {
        if (profile?.telegramId) {
          fetchListingsWithFilters(0, true);
          fetchBusinessProfile();
        }
      }, 1000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.telegramId]);

  // Завантаження балансу користувача
  const fetchUserBalance = async () => {
    if (!profile?.telegramId) return;
    try {
      const response = await fetch(`/api/user/balance?telegramId=${profile.telegramId}`);
      if (response.ok) {
        const data = await response.json();
        setUserBalance(data.balance || 0);
      }
    } catch (error) {
      console.error('Error fetching user balance:', error);
    }
  };

  const LISTINGS_PAGE_SIZE = 20;

  const consumeBusinessDeepLink = (data: {
    hasProfile: boolean;
    isActive: boolean;
    profile: BusinessProfileData | null;
  }) => {
    if (typeof window === 'undefined') return;
    const flagged =
      pendingBusinessDeepLinkRef.current ||
      sessionStorage.getItem('openBusinessFlow') === '1';
    if (!flagged) return;

    pendingBusinessDeepLinkRef.current = false;
    sessionStorage.removeItem('openBusinessFlow');

    const hasUsableProfile = Boolean(data.hasProfile && data.profile);
    const cabinet = data.profile
      ? resolveBusinessCabinetState({
          subscriptionStatus: data.profile.subscriptionStatus || 'draft',
          subscriptionEndsAt: data.profile.subscriptionEndsAt ?? null,
          plan: data.profile.plan ?? null,
          businessName: data.profile.businessName ?? null,
        })
      : 'inactive';

    // Вже створений кабінет (не чернетка) → Business-профіль; інакше — створення/продовження
    if (hasUsableProfile && cabinet !== 'draft') {
      setProfileViewMode('business');
      if (data.isActive) {
        void fetchBusinessStats();
      }
      tg?.HapticFeedback?.impactOccurred?.('light');
      return;
    }

    setBusinessEditMode(false);
    setBusinessRenewMode(false);
    setBusinessPlanPickerMode(false);
    setShowBusinessFlow(true);
    tg?.HapticFeedback?.impactOccurred?.('medium');
  };

  const fetchBusinessProfile = async () => {
    const telegramId = resolvePaymentTelegramId(tg, profile?.telegramId);
    if (!telegramId) return;
    try {
      const res = await fetch(
        `/api/user/business-profile?telegramId=${encodeURIComponent(String(telegramId))}`
      );
      if (!res.ok) {
        consumeBusinessDeepLink({
          hasProfile: false,
          isActive: false,
          profile: null,
        });
        return;
      }
      const data = await res.json();
      const hasProfile = Boolean(data.hasProfile);
      const isActive = Boolean(data.isActive);
      const isSuspended = Boolean(data.isSuspended);
      const nextProfile = data.profile
        ? ({
            ...data.profile,
            isPublished:
              typeof data.isPublished === 'boolean'
                ? data.isPublished
                : data.profile.isPublished,
            moderationStatus: data.moderationStatus || data.profile.moderationStatus || 'approved',
            rejectionReason: data.rejectionReason || data.profile.rejectionReason || null,
            ownerPublished:
              typeof data.ownerPublished === 'boolean'
                ? data.ownerPublished
                : data.profile.isPublished,
          } as BusinessProfileData)
        : null;
      setIsBusinessActive(isActive);
      setHasBusinessProfile(hasProfile);
      setIsBusinessSuspended(isSuspended);
      setBusinessProfile(nextProfile);
      await refreshBusinessStatus();
      if (!hasProfile) {
        // Не скидаємо personal, якщо зараз відкриваємо deep-link create
        if (
          !pendingBusinessDeepLinkRef.current &&
          sessionStorage.getItem('openBusinessFlow') !== '1'
        ) {
          setProfileViewMode('personal');
        }
        setBusinessStats(null);
      } else if (profileViewMode === 'business') {
        void fetchBusinessStats();
      }
      consumeBusinessDeepLink({
        hasProfile,
        isActive,
        profile: nextProfile,
      });
    } catch (e) {
      console.error('Error fetching business profile:', e);
      consumeBusinessDeepLink({
        hasProfile: false,
        isActive: false,
        profile: null,
      });
    }
  };

  const fetchBusinessStats = async () => {
    if (!profile?.telegramId) return;
    try {
      const res = await fetch(`/api/user/business-profile/stats?telegramId=${profile.telegramId}`);
      if (!res.ok) {
        setBusinessStats(null);
        return;
      }
      const data = await res.json();
      const num = (value: unknown) => {
        const n = Number(value ?? 0);
        return Number.isFinite(n) ? n : 0;
      };
      setBusinessStats({
        followersCount: num(data.followersCount ?? data.followerscount),
        profileViews: num(data.profileViews ?? data.profileviews),
        listingViews: num(data.listingViews ?? data.listingviews),
        contactClicks: num(data.contactClicks ?? data.contactclicks),
        activeListings: num(data.activeListings ?? data.activelistings),
        totalListings: num(data.totalListings ?? data.totallistings),
        pendingListings: num(data.pendingListings ?? data.pendinglistings),
        inactiveListings: num(data.inactiveListings ?? data.inactivelistings),
        favoritesTotal: num(data.favoritesTotal ?? data.favoritestotal),
      });
    } catch (e) {
      console.error('Error fetching business stats:', e);
      setBusinessStats(null);
    }
  };

  const listingsRequestRef = useRef(0);

  const beginListingsReload = () => {
    listingsRequestRef.current += 1;
    setUserListings([]);
    setHasMore(false);
    setListingsLoading(true);
  };

  // Функція для завантаження оголошень з фільтрами (20 за раз, коректний offset і hasMore)
  const fetchListingsWithFilters = async (offset = 0, reset = false) => {
    if (!profile?.telegramId) return;
    const requestId = reset ? ++listingsRequestRef.current : listingsRequestRef.current;
    if (reset) setListingsLoading(true);

    // Розділяємо особисті / business за режимом кабінету, а не лише за isBusinessActive —
    // інакше вкладка «Неактивні» показує мішанину або порожнечу після переносу.
    const businessMode = profileViewMode === 'business' && hasBusinessProfile;
    const personalMode = profileViewMode === 'personal' && hasBusinessProfile;

    let url = `/api/listings?userId=${profile.telegramId}&viewerId=${profile.telegramId}&limit=${LISTINGS_PAGE_SIZE}&offset=${offset}`;
    if (selectedStatus !== 'all') {
      url += `&status=${selectedStatus}`;
    }
    if (selectedCategory !== 'all') {
      url += `&category=${selectedCategory}`;
    }
    if (businessMode) {
      url += `&profileType=business`;
    } else if (personalMode) {
      url += `&profileType=personal`;
    }

    try {
      const response = await fetch(url);
      if (!response.ok) {
        console.error('Failed to fetch listings:', response.status);
        return { listings: [], total: 0 };
      }
      const data = await response.json();
      if (requestId !== listingsRequestRef.current) return data;
      const list = data.listings || [];
      const total = data.total ?? 0;

      if (reset) {
        setUserListings(list);
        setListingsOffset(list.length);
        setTotalListings(total);
        setHasMore(list.length < total);
      } else {
        setUserListings(prev => [...prev, ...list]);
        const newOffset = offset + list.length;
        setListingsOffset(newOffset);
        setTotalListings(total);
        setHasMore(newOffset < total);
      }
      return data;
    } catch (err) {
      console.error('Error fetching user listings:', err);
      return { listings: [], total: 0 };
    } finally {
      if (requestId === listingsRequestRef.current) {
        setListingsLoading(false);
      }
    }
  };

  useEffect(() => {
    if (profile && typeof profile.balance === 'number') {
      setUserBalance(profile.balance);
    }
  }, [profile]);

  useEffect(() => {
    if (profile?.telegramId) {
      void fetchListingsWithFilters(0, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.telegramId, selectedStatus, selectedCategory, profileViewMode, hasBusinessProfile]);

  useEffect(() => {
    const telegramId = resolvePaymentTelegramId(tg, profile?.telegramId);
    if (telegramId) {
      void fetchBusinessProfile();
    }
  }, [profile?.telegramId, tg?.initDataUnsafe?.user?.id]);

  useEffect(() => {
    if (profile?.telegramId && profileViewMode === 'business' && hasBusinessProfile) {
      void fetchBusinessProfile();
    }
  }, [profileViewMode, hasBusinessProfile, profile?.telegramId]);

  useEffect(() => {
    if (hasBusinessProfile && profileViewMode === 'business' && profile?.telegramId) {
      void fetchBusinessStats();
    }
  }, [hasBusinessProfile, profileViewMode, profile?.telegramId]);

  // Обробка пропуску реклами
  const handlePromotionSkipped = async () => {
    if (!selectedListingForPromotion) return;

    const listingId = selectedListingForPromotion.id;
    const telegramId = resolvePaymentTelegramId(tg, profile?.telegramId);
    if (!telegramId) {
      showToast(t('common.error'), 'error');
      return;
    }

    try {
      const listingResponse = await fetch(`/api/listings/${listingId}`);
      if (!listingResponse.ok) {
        throw new Error(t('common.error'));
      }

      const listing = await listingResponse.json();

      if (listing.status !== 'active' && listing.status !== 'pending_moderation') {
        const submitResponse = await fetch(`/api/listings/${listingId}/submit-moderation`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ telegramId }),
        });

        const submitData = await submitResponse.json().catch(() => ({}));
        if (!submitResponse.ok) {
          throw new Error(submitData.error || 'Failed to submit listing for moderation');
        }

        showToast(t('editListing.sentToModeration'), 'success');
      }

      tg?.HapticFeedback.notificationOccurred('success');
      await fetchListingsWithFilters(0, true);
      setShowPromotionModal(false);
      setSelectedListingForPromotion(null);
      setPromotionOpenSource(null);
    } catch (error: any) {
      console.error('Error skipping promotion:', error);
      showToast(error.message || t('common.error'), 'error');
      tg?.HapticFeedback.notificationOccurred('error');
      throw error;
    }
  };

  // Обробка підтвердження оплати в PaymentSummaryModal
  const handlePaymentConfirm = async (paymentMethod: 'balance' | 'direct') => {
    if (!selectedListingForPromotion || !selectedPromotionType) return;

    const telegramId = resolvePaymentTelegramId(tg, profile?.telegramId);
    if (!telegramId) {
      showToast(t('common.error'), 'error');
      throw new Error('Missing telegramId');
    }
    
    try {
      const listingId = selectedListingForPromotion.id;
      
      const response = await fetch('/api/listings/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegramId,
          listingId,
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
      }

      // Успішна оплата з балансу
      // Логіка відправки на модерацію вже обробляється в API (processPromotionPurchaseFromBalance)
      // Тут просто показуємо успішне повідомлення
      showToast(t('promotions.promotionSuccess'), 'success');
      
      tg?.HapticFeedback.notificationOccurred('success');
      await fetchListingsWithFilters(0, true);
      setShowPaymentSummaryModal(false);
      setShowPromotionModal(false);
      setSelectedListingForPromotion(null);
      setSelectedPromotionType(null);
      setPromotionOpenSource(null);
    } catch (error: any) {
      console.error('Error in payment confirmation:', error);
      showToast(error.message || t('promotions.promotionError'), 'error');
      tg?.HapticFeedback.notificationOccurred('error');
      throw error;
    }
  };

  const loadMoreListings = async () => {
    await fetchListingsWithFilters(listingsOffset, false);
    tg?.HapticFeedback.impactOccurred('light');
  };

  if (loading) {
    return (
      <div className="pb-24 flex min-h-screen items-center justify-center">
        <div className={ac.mutedText}>{t('common.loading')}</div>
      </div>
    );
  }

  if (!profile) {
    const botLink = getBotBaseUrl();

    return (
      <div className="flex h-screen min-h-screen flex-col overflow-hidden px-4 pb-24">
        <h2 className={`text-2xl font-bold mb-2 pt-2 ${ac.pageHeading}`}>{t('navigation.profile')}</h2>
        <p className="text-sm text-gray-400 mb-8">{t('profileNotFound.subtitle')}</p>

        <div className="flex-1 flex items-start justify-center pt-8 pb-20">
          <div className="max-w-sm mx-auto px-4 w-full">
            <div
              className={`rounded-3xl border p-8 text-center ${
                isLight
                  ? 'border-gray-200 bg-white shadow-sm'
                  : 'border-white/15 bg-white/[0.06] backdrop-blur-sm'
              }`}
            >
              <div className="flex items-center justify-center mx-auto mb-6">
                <div className={isLight ? 'text-gray-700' : 'text-white'} style={{ width: '64px', height: '64px' }}>
                  <svg width="64" height="64" viewBox="0 0 39 39" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M37 19.4959C37.0055 22.9702 35.9722 26.3667 34.0328 29.2493C32.4333 31.6351 30.2705 33.5901 27.7358 34.9412C25.201 36.2924 22.3724 36.9981 19.5 36.9959C16.6276 36.9981 13.7989 36.2924 11.2642 34.9412C8.72943 33.5901 6.56668 31.6351 4.96722 29.2493C3.4442 26.979 2.47425 24.3834 2.13515 21.6707C1.79605 18.958 2.09721 16.2035 3.01451 13.6282C3.9318 11.0528 5.43971 8.72817 7.41735 6.84063C9.39499 4.95309 11.7873 3.55513 14.4026 2.75882C17.0179 1.96252 19.7834 1.79002 22.4774 2.25515C25.1714 2.72028 27.7189 3.8101 29.9158 5.43725C32.1127 7.06441 33.8978 9.18363 35.128 11.625C36.3582 14.0664 36.9993 16.7621 37 19.4959Z" stroke="currentColor" strokeWidth="4"/>
                    <path d="M21.4445 13.6626C21.4445 14.1783 21.2397 14.6729 20.875 15.0375C20.5104 15.4022 20.0158 15.6071 19.5001 15.6071V19.4959C21.0472 19.4959 22.5309 18.8814 23.6249 17.7874C24.7188 16.6934 25.3334 15.2097 25.3334 13.6626H21.4445ZM19.5001 15.6071C18.9844 15.6071 18.4898 15.4022 18.1252 15.0375C17.7605 14.6729 17.5556 14.1783 17.5556 13.6626H13.6668C13.6668 15.2097 14.2813 16.6934 15.3753 17.7874C16.4693 18.8814 17.953 19.4959 19.5001 19.4959V15.6071ZM17.5556 13.6626C17.5556 13.1469 17.7605 12.6523 18.1252 12.2877C18.4898 11.923 18.9844 11.7182 19.5001 11.7182V7.82928C17.953 7.82928 16.4693 8.44387 15.3753 9.53783C14.2813 10.6318 13.6668 12.1155 13.6668 13.6626H17.5556ZM19.5001 11.7182C20.0158 11.7182 20.5104 11.923 20.875 12.2877C21.2397 12.6523 21.4445 13.1469 21.4445 13.6626H25.3334C25.3334 12.1155 24.7188 10.6318 23.6249 9.53783C22.5309 8.44387 21.0472 7.82928 19.5001 7.82928V11.7182ZM6.21176 30.8826L4.34704 30.3284L4.04565 31.3454L4.73593 32.1484L6.21176 30.8826ZM32.7884 30.8826L34.2662 32.1484L34.9545 31.3454L34.6531 30.3284L32.7884 30.8826ZM13.6668 27.2737H25.3334V23.3848H13.6668V27.2737ZM13.6668 23.3848C11.5727 23.3842 9.5344 24.0597 7.85516 25.3108C6.17593 26.5619 4.94552 28.3217 4.34704 30.3284L8.07454 31.4368C8.43421 30.2333 9.17274 29.178 10.1803 28.4279C11.1879 27.6778 12.4107 27.273 13.6668 27.2737V23.3848ZM19.5001 35.0515C17.2552 35.054 15.0365 34.5694 12.9971 33.6311C10.9577 32.6928 9.14621 31.3232 7.6876 29.6168L4.73593 32.1484C6.5596 34.2805 8.8239 35.9918 11.3728 37.1644C13.9216 38.3369 16.6944 38.9429 19.5001 38.9404V35.0515ZM25.3334 27.2737C27.972 27.2737 30.2062 29.0276 30.9256 31.4387L34.6531 30.3284C34.0547 28.322 32.8227 26.5624 31.1438 25.3113C29.465 24.0603 27.4271 23.3846 25.3334 23.3848V27.2737ZM31.3126 29.6168C29.854 31.3232 28.0425 32.6928 26.0031 33.6311C23.9637 34.5694 21.745 35.054 19.5001 35.0515V38.9404C22.3057 38.9429 25.0785 38.3369 27.6274 37.1644C30.1763 35.9918 32.4425 34.2805 34.2662 32.1484L31.3126 29.6168Z" fill="currentColor"/>
                  </svg>
                </div>
              </div>
              <h3 className={`text-xl font-bold mb-3 ${ac.pageHeading}`}>
                {t('profileNotFound.title')}
              </h3>
              <p className="text-sm text-gray-400 mb-5 leading-relaxed">
                {t('profileNotFound.description')}
              </p>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (tg && tg.openTelegramLink) {
                      tg.openTelegramLink(botLink);
                      tg.HapticFeedback?.impactOccurred('medium');
                    } else {
                      window.location.href = botLink;
                    }
                  }}
                  className="inline-flex w-full items-center justify-center rounded-2xl bg-[#C8E6A0] px-4 py-3 text-sm font-semibold text-[#1a1a1a] hover:opacity-90"
                >
                  {t('profileNotFound.createButton')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    router.push(`/${lang}/complete-registration`);
                    tg?.HapticFeedback?.impactOccurred('light');
                  }}
                  className={
                    isLight
                      ? 'inline-flex w-full items-center justify-center rounded-2xl border border-gray-300 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-100'
                      : 'inline-flex w-full items-center justify-center rounded-2xl border border-white/20 bg-white/[0.06] px-4 py-3 text-sm font-semibold text-white/90 hover:bg-white/[0.1]'
                  }
                >
                  {t('profileNotFound.stepsInApp')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Формуємо ім'я: якщо є firstName або lastName, об'єднуємо їх, інакше username, інакше fallback
  const displayName = (() => {
    const firstName = (profile.firstName || '').trim();
    const lastName = (profile.lastName || '').trim();
    
    // Якщо обидва поля однакові (наприклад, обидва "User"), показуємо тільки один
    if (firstName && lastName && firstName === lastName) {
      return firstName;
    }
    
    if (firstName || lastName) {
      const fullName = `${firstName} ${lastName}`.trim();
      // Перевіряємо, чи не є це просто дублікат "User User"
      if (fullName === 'User User' || fullName === 'user user') {
        return firstName || lastName || profile.username || t('common.user');
      }
      return fullName;
    }
    if (profile.username) {
      return profile.username;
    }
    return t('common.user');
  })();
  const displayUsername = profile.username ? `@${profile.username}` : '';
  const profileTelegramId = resolvePaymentTelegramId(tg, profile?.telegramId);
  const showBusinessSwitcher = Boolean(profileTelegramId);
  const businessCabinetState = businessProfile
    ? resolveBusinessCabinetState({
        subscriptionStatus: businessProfile.subscriptionStatus || 'draft',
        subscriptionEndsAt: businessProfile.subscriptionEndsAt,
        plan: businessProfile.plan,
        businessName: businessProfile.businessName,
      })
    : null;
  const businessSwitcherStatusLabel = (() => {
    if (!businessProfile) return t('businessProfile.switcher.statusCreate');
    // Pause / deactivate hides profile but may keep subscriptionStatus=active
    if (businessProfile.moderationStatus === 'pending') {
      return t('businessProfile.switcher.statusPending');
    }
    if (businessProfile.moderationStatus === 'rejected') {
      return t('businessProfile.switcher.statusRejected');
    }
    if (businessProfile.isPublished === false) {
      return t('businessProfile.switcher.statusInactive');
    }
    if (businessCabinetState === 'active') return null;
    if (businessCabinetState === 'suspended') return t('businessProfile.switcher.statusSuspended');
    if (businessCabinetState === 'draft') return t('businessProfile.switcher.statusDraft');
    if (businessCabinetState === 'inactive') return t('businessProfile.switcher.statusInactive');
    return null;
  })();
  const businessDisplayName =
    businessProfile?.businessName?.trim() || t('businessProfile.switcher.business');
  const isBusinessView = profileViewMode === 'business' && Boolean(businessProfile);
  const headerPhoto = profile.avatar || null;
  const headerPhotoUrl = headerPhoto ? getResolvedImageUrl(headerPhoto) : null;
  const headerInitial = displayName.charAt(0).toUpperCase();

  const renderUserListingCards = () => {
    if (listingsLoading && userListings.length === 0) {
      return (
        <div className="space-y-3" aria-hidden>
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className={`h-28 animate-pulse rounded-2xl ${isLight ? 'bg-gray-200/80' : 'bg-white/10'}`}
            />
          ))}
        </div>
      );
    }
    if (userListings.length === 0) {
      const emptyTitle = isBusinessView
        ? businessListingTab === 'inactive'
          ? t('businessProfile.owner.emptyInactive')
          : businessListingTab === 'moderation'
            ? t('moderation.noListings')
            : t('businessProfile.owner.noListings')
        : t('sales.noListings');
      const emptyHint = isBusinessView
        ? businessListingTab === 'inactive'
          ? t('businessProfile.owner.emptyInactiveHint')
          : businessListingTab === 'moderation'
            ? ''
            : t('sales.createFirst')
        : t('sales.createFirst');
      return (
        <div className="py-16 text-center">
          <p className={`mb-2 font-medium ${ac.pageHeading}`}>{emptyTitle}</p>
          {emptyHint ? <p className={`text-sm ${ac.salesEmptyHint}`}>{emptyHint}</p> : null}
        </div>
      );
    }

    return (
      <>
        <div className="space-y-3">
          {userListings.map((listing) => {
            const isSold = listing.status === 'sold';
            const isDeactivated =
              (listing.status as string) === 'deactivated' || (listing.status as string) === 'hidden';
            const isExpired = listing.status === 'expired';
            return (
              <ProfileListingCard
                key={listing.id}
                listing={{ ...listing, favoritesCount: listing.favoritesCount || 0 }}
                alwaysShowStats
                showListingProfileSource={isBusinessView}
                isFavorite={favorites.has(listing.id)}
                isSold={isSold}
                isDeactivated={isDeactivated || isExpired}
                onSelect={(selectedListing) => {
                  if (onSelectListing) {
                    fetch(`/api/listings/${selectedListing.id}`)
                      .then((res) => res.json())
                      .then((data) => {
                        onSelectListing({ ...selectedListing, ...data });
                      })
                      .catch((err) => console.error('Error loading listing:', err));
                  }
                }}
                onEdit={() => {
                  if (listing.status === 'pending_moderation') {
                    showToast(
                      t('editListing.cannotEditOnModeration') || 'Не можна редагувати оголошення під час модерації',
                      'error'
                    );
                    tg?.HapticFeedback.notificationOccurred('error');
                    return;
                  }
                  setEditingListing(listing);
                }}
                onReactivate={() => {
                  setSelectedListingForReactivation(listing.id);
                  setShowReactivateFlow(true);
                  tg?.HapticFeedback.impactOccurred('light');
                }}
                onMarkAsSold={() => {
                  if (listing.status === 'pending_moderation') {
                    showToast(
                      t('editListing.cannotEditOnModeration') || 'Не можна позначати як продане під час модерації',
                      'error'
                    );
                    return;
                  }
                  if (listing.status === 'rejected') {
                    showToast(
                      t('editListing.cannotMarkSoldRejected') || 'Не можна позначати як продане відхилене оголошення',
                      'error'
                    );
                    return;
                  }
                  setConfirmModal({
                    isOpen: true,
                    title: t('editListing.markAsSold'),
                    message: t('editListing.confirmMarkSold'),
                    onConfirm: async () => {
                      try {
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
                        formData.append('telegramId', profile.telegramId);
                        formData.append('status', 'sold');

                        const response = await fetch(`/api/listings/${listing.id}/update`, {
                          method: 'PUT',
                          body: formData,
                        });

                        if (response.ok) {
                          showToast(t('editListing.listingMarkedSold'), 'success');
                          tg?.HapticFeedback.notificationOccurred('success');
                          setConfirmModal({ ...confirmModal, isOpen: false });
                          invalidateCache('bazaarListingsState');
                          invalidateCache('listings:');
                          await fetchListingsWithFilters(0, true);
                          void refetchStats();
                          router.refresh();
                        } else {
                          const errorData = await response.json().catch(() => ({}));
                          console.error('Error updating listing:', errorData);
                          showToast(t('editListing.updateError'), 'error');
                        }
                      } catch (error) {
                        console.error('Error marking listing as sold:', error);
                        showToast(t('editListing.updateError'), 'error');
                      }
                    },
                    confirmText: t('editListing.markAsSold'),
                    cancelText: t('common.cancel'),
                    confirmButtonClass: 'bg-green-500 hover:bg-green-600',
                  });
                }}
                onPromote={() => {
                  setSelectedListingForPromotion(listing);
                  setShowPromotionModal(true);
                  setPromotionOpenSource('manual');
                  tg?.HapticFeedback.impactOccurred('light');
                }}
                onDistribute={
                  listing.status === 'active'
                    ? () => {
                        setSelectedListingForDistribute(listing);
                        setShowDistributeModal(true);
                        tg?.HapticFeedback.impactOccurred('light');
                      }
                    : undefined
                }
                viewerTelegramId={profile.telegramId}
                showToast={showToast}
                onAutoRenewChange={(listingId, autoRenew) => {
                  setUserListings((prev) =>
                    prev.map((l) => (l.id === listingId ? { ...l, autoRenew } : l))
                  );
                }}
                tg={tg}
              />
            );
          })}
        </div>
        {!isBusinessView && hasMore && userListings.length > 0 && userListings.length < totalListings && (
          <div className="py-6">
            <button onClick={loadMoreListings} className={ac.salesFilterBar}>
              {t('sales.showMore')}
            </button>
          </div>
        )}
      </>
    );
  };

  const openBusinessPreview = () => {
    if (!profile?.telegramId || !businessProfile) return;
    onPreviewBusinessProfile?.({
      telegramId: profile.telegramId,
      name: businessProfile.businessName,
      avatar: businessProfile.logo || profile.avatar || '',
      username: profile.username || undefined,
      phone: businessProfile.phone || profile.phone || undefined,
    });
    tg?.HapticFeedback.impactOccurred('light');
  };

  const openBusinessEdit = () => {
    setShowBusinessSettings(true);
    tg?.HapticFeedback.impactOccurred('light');
  };

  const openBusinessSubscription = () => {
    setShowBusinessSubscriptionSheet(true);
    tg?.HapticFeedback.impactOccurred('light');
  };

  const openBusinessStats = () => {
    setShowBusinessStatsSheet(true);
    tg?.HapticFeedback.impactOccurred('light');
  };

  const openBusinessChangePlan = () => {
    setShowBusinessSubscriptionSheet(false);
    setBusinessRenewMode(false);
    setBusinessPlanPickerMode(true);
    setBusinessEditMode(false);
    setShowBusinessFlow(true);
    tg?.HapticFeedback.impactOccurred('light');
  };

  const statusForBusinessTab = (tab: BusinessListingTab) =>
    tab === 'moderation' ? 'pending_moderation' : tab === 'inactive' ? 'inactive' : 'active';

  const handleBusinessListingTabChange = (tab: BusinessListingTab) => {
    if (tab === businessListingTab) return;
    setBusinessListingTab(tab);
    setSelectedStatus(statusForBusinessTab(tab));
    beginListingsReload();
    void fetchBusinessStats();
    tg?.HapticFeedback.impactOccurred('light');
  };

  const handleProfileModeChange = (mode: ProfileViewMode) => {
    if (mode === 'business' && !businessProfile) {
      setBusinessEditMode(false);
      setBusinessRenewMode(false);
      setBusinessPlanPickerMode(false);
      setShowBusinessFlow(true);
      tg?.HapticFeedback.impactOccurred('medium');
      return;
    }
    if (mode === profileViewMode) return;
    if (mode === 'business') {
      setBusinessListingTab('active');
      setSelectedStatus('active');
      setSelectedCategory('all');
    } else {
      setSelectedStatus('all');
    }
    beginListingsReload();
    setProfileViewMode(mode);
    if (mode === 'business' && businessProfile) {
      void fetchBusinessStats();
    }
    void refreshBusinessStatus();
    tg?.HapticFeedback.impactOccurred('light');
  };

  const openBusinessPromote = () => {
    const activeListing = userListings.find((listing) => listing.status === 'active');
    if (activeListing) {
      setSelectedListingForPromotion(activeListing);
      setShowPromotionModal(true);
      setPromotionOpenSource('manual');
      tg?.HapticFeedback.impactOccurred('light');
      return;
    }
    showToast(t('sales.noListings'), 'error');
  };

  return (
    <>
    <div className="flex flex-col">
      <div>
      {isBusinessView ? (
        businessProfile ? (
        <>
        {isBusinessSuspended && (
          <div className="px-4 pb-2">
            <BusinessSuspendedCard
              onRenew={() => {
                setBusinessEditMode(false);
                setBusinessPlanPickerMode(false);
                setBusinessRenewMode(true);
                setShowBusinessFlow(true);
                tg?.HapticFeedback.impactOccurred('medium');
              }}
            />
          </div>
        )}
        {!isBusinessActive && !isBusinessSuspended && (
          <div className="px-4 pb-2">
            <BusinessPromoCard
              variant="continue"
              onCreate={() => {
                setBusinessEditMode(false);
                setBusinessRenewMode(false);
                setBusinessPlanPickerMode(false);
                setShowBusinessFlow(true);
                tg?.HapticFeedback.impactOccurred('medium');
              }}
            />
          </div>
        )}
        <BusinessOwnerProfileView
          personalName={displayName}
          personalAvatar={profile.avatar}
          businessProfile={businessProfile}
          businessStats={businessStats ?? EMPTY_BUSINESS_PROFILE_STATS}
          rating={profile.rating || 0}
          reviewsCount={profile.reviewsCount || 0}
          profileViewMode={profileViewMode}
          onProfileModeChange={handleProfileModeChange}
          businessStatusLabel={businessSwitcherStatusLabel}
          listingTab={businessListingTab}
          onListingTabChange={handleBusinessListingTabChange}
          onPreviewProfile={openBusinessPreview}
          onEditBusiness={openBusinessEdit}
          onManageSubscription={openBusinessSubscription}
          onViewAllStats={openBusinessStats}
          onPromoteListings={openBusinessPromote}
          onCreateListing={onCreateListing}
          renderListings={renderUserListingCards}
          hasMoreListings={hasMore && userListings.length > 0 && userListings.length < totalListings}
          onLoadMore={loadMoreListings}
        />
        </>
        ) : (
          <div className="px-4 py-16 text-center">
            <p className={ac.mutedText}>{t('common.loading')}</p>
          </div>
        )
      ) : (
      <>
      {showBusinessSwitcher && (
        <div className="px-4 pb-3 pt-1">
          <ProfileModeSwitcherRich
            mode={profileViewMode}
            onChange={handleProfileModeChange}
            personalName={displayName}
            personalAvatar={profile.avatar}
            businessName={businessDisplayName}
            businessLogo={businessProfile?.logo}
            businessStatusLabel={businessSwitcherStatusLabel}
          />
        </div>
      )}
      {/* Профіль хедер */}
      <div className="pb-4 max-lg:-mt-0.5">
        <div className="px-4 pt-1">
        <div className="flex items-start gap-4">
          <div 
            className={`overflow-hidden flex-shrink-0 relative cursor-pointer select-none border-2 w-16 h-16 rounded-full ${
              isLight ? 'bg-white border-gray-200' : 'bg-[#1C1C1C] border-white'
            }`}
            {...avatarLongPress}
          >
            {headerPhotoUrl ? (
              <>
                <div className={`absolute inset-0 animate-pulse ${isLight ? 'bg-gray-200' : 'bg-[#2A2A2A]'}`} />
                <img 
                  src={headerPhotoUrl}
                  alt={displayName}
                  className="w-full h-full relative z-10 object-cover"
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
                <div className="hidden avatar-placeholder w-full h-full flex items-center justify-center bg-gray-800 text-white text-xl font-bold relative z-10">
                  {headerInitial}
                </div>
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gray-800 text-white text-xl font-bold">
                {headerInitial}
              </div>
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex-1 min-w-0">
                <h2 className={`text-lg font-bold mb-1 truncate ${ac.pageHeading}`}>{displayName}</h2>
                {displayUsername ? (
                  <p className={`text-sm truncate ${ac.mutedText}`}>{displayUsername}</p>
                ) : null}
              </div>
              
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => {
                    setShowReferralModal(true);
                    tg?.HapticFeedback.impactOccurred('light');
                  }}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                    isLight
                      ? 'border-gray-300 text-gray-800 hover:bg-gray-100'
                      : 'border-white text-white hover:bg-white/10'
                  }`}
                  title={t('referral.menuButton') || 'Реферальна програма'}
                >
                  <Gift size={18} />
                </button>
                <button
                  onClick={() => {
                    setIsEditModalOpen(true);
                    tg?.HapticFeedback.impactOccurred('light');
                  }}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                    isLight
                      ? 'border-gray-300 text-gray-800 hover:bg-gray-100'
                      : 'border-white text-white hover:bg-white/10'
                  }`}
                >
                  <Edit2 size={18} />
                </button>
              </div>
            </div>
            
            <div className="mt-3 space-y-1.5">
              {dashboardStats && (
                <div className={`flex items-center gap-2 text-sm ${ac.mutedText}`}>
                  <Megaphone size={16} className={`flex-shrink-0 ${ac.mutedText}`} />
                  <span>
                    {Number(dashboardStats.activeListings) || 0} {t('sales.active')}
                  </span>
                </div>
              )}
              {profile.balance !== undefined && (
                <div className={`flex items-center gap-2 text-sm ${ac.mutedText}`}>
                  <Wallet size={16} className={`flex-shrink-0 ${ac.mutedText}`} />
                  <span>
                    {t('profile.balance')}: {profile.balance.toFixed(2)}€
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      </div>

      <div className="px-4 pb-2">
        {isBusinessSuspended && (
          <BusinessSuspendedCard
            onRenew={() => {
              setBusinessEditMode(false);
              setBusinessPlanPickerMode(false);
              setBusinessRenewMode(true);
              setShowBusinessFlow(true);
              tg?.HapticFeedback.impactOccurred('medium');
            }}
          />
        )}
        {!isBusinessActive && !isBusinessSuspended && (
          <BusinessPromoCard
            variant={hasBusinessProfile ? 'continue' : 'create'}
            onCreate={() => {
              setBusinessEditMode(false);
              setBusinessRenewMode(false);
              setBusinessPlanPickerMode(false);
              setShowBusinessFlow(true);
              tg?.HapticFeedback.impactOccurred('medium');
            }}
          />
        )}
      </div>

      <div className="px-4 space-y-3 pb-4">
        <button 
          className="w-full bg-[#C8E6A0] hover:opacity-90 active:opacity-80 text-[#1a1a1a] font-semibold py-3 rounded-2xl flex items-center justify-center gap-2 transition-colors"
          onClick={() => {
            setShowTopUpModal(true);
            tg?.HapticFeedback.impactOccurred('medium');
          }}
        >
          <Wallet size={20} />
          {t('profile.topUpBalance')}
        </button>

        <button 
          className={`w-full bg-transparent font-semibold py-3 rounded-2xl flex items-center justify-center gap-2 transition-colors border-2 ${
            isLight
              ? 'border-gray-300 text-gray-900 hover:bg-gray-100'
              : 'border-white text-white hover:bg-white/10'
          }`}
          onClick={() => {
            if (onCreateListing) {
              onCreateListing();
            }
            tg?.HapticFeedback.impactOccurred('medium');
          }}
        >
          <Plus size={20} />
          {t('createListing.title')}
        </button>
      </div>

      <div className="px-4 pb-4">
        <div className={`border-t ${isLight ? 'border-gray-200' : 'border-white/20'}`}></div>
      </div>

      <div className="px-4">
        <h3 className={`text-lg font-semibold mb-3 ${ac.pageHeading}`}>{t('sales.title')}</h3>
        
        <div className="flex gap-2 mb-4">
            {/* Фільтр за статусом */}
            <button
              ref={statusFilterRef}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsStatusFilterOpen(!isStatusFilterOpen);
                setIsCategoryFilterOpen(false);
                tg?.HapticFeedback.impactOccurred('light');
              }}
              className={ac.profileCard}
            >
              <span className={ac.profileCardText}>
                {selectedStatus === 'all' ? t('sales.allStatuses') : 
                 selectedStatus === 'active' ? t('listing.active') :
                 selectedStatus === 'pending_moderation' ? t('profile.onModeration') :
                 selectedStatus === 'rejected' ? t('sales.rejected') :
                 selectedStatus === 'deactivated' ? t('sales.deactivated') :
                 selectedStatus === 'inactive' ? t('businessProfile.owner.tabInactive') :
                 selectedStatus === 'sold' ? t('listing.sold') : t('sales.allStatuses')}
              </span>
              <ChevronDown size={16} className={`${ac.profileCardChevron} transition-transform ${isStatusFilterOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Фільтр за категорією */}
            <button
              ref={categoryFilterRef}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsCategoryFilterOpen(!isCategoryFilterOpen);
                setIsStatusFilterOpen(false);
                tg?.HapticFeedback.impactOccurred('light');
              }}
              className={ac.profileCard}
            >
              <span className={`${ac.profileCardText} truncate`}>
                {selectedCategory === 'all' ? (
                  t('sales.allCategories')
                ) : (
                  categories.find(c => c.id === selectedCategory)?.name || selectedCategory
                )}
              </span>
              <ChevronDown size={16} className={`${ac.profileCardChevron} flex-shrink-0 transition-transform ${isCategoryFilterOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Backdrop для статусу */}
          {isStatusFilterOpen && (
            <div 
              className="fixed inset-0 z-[9999]"
              onClick={() => {
                setIsStatusFilterOpen(false);
              }}
              onWheel={(e) => {
                // Предотвращаем закрытие меню при скролле фона
                e.stopPropagation();
              }}
              onTouchMove={(e) => {
                // Предотвращаем закрытие меню при скролле на мобильных
                e.stopPropagation();
              }}
            />
          )}

          {/* Меню статусу */}
          {isStatusFilterOpen && (
            <div 
              id="status-filter-menu"
              className={`fixed rounded-xl border shadow-2xl z-[10000] max-h-[50vh] overflow-y-auto overscroll-contain ${
                isLight ? 'bg-white border-gray-200' : 'bg-[#1C1C1C] border-white/20'
              }`}
              style={{
                top: `${statusMenuPosition.top + 8}px`,
                left: `${statusMenuPosition.left}px`,
                width: `${statusMenuPosition.width}px`
              }}
              onClick={(e) => e.stopPropagation()}
              onWheel={(e) => {
                // Разрешаем скролл внутри меню
                e.stopPropagation();
              }}
              onTouchMove={(e) => {
                // Разрешаем скролл на мобильных устройствах
                e.stopPropagation();
              }}
            >
              {['all', 'active', 'pending_moderation', 'rejected', 'deactivated', 'sold'].map(status => (
                <button
                  key={status}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (status !== selectedStatus) {
                      setSelectedStatus(status);
                      beginListingsReload();
                    }
                    setIsStatusFilterOpen(false);
                    tg?.HapticFeedback.impactOccurred('light');
                  }}
                  className={`w-full px-3 py-2.5 text-left text-sm transition-colors border-b last:border-b-0 ${
                    isLight
                      ? 'border-gray-100 hover:bg-gray-50 ' +
                        (selectedStatus === status ? 'bg-[#3F5331]/20 text-[#3F5331]' : 'text-gray-900')
                      : 'border-white/10 hover:bg-white/10 ' +
                        (selectedStatus === status ? 'bg-[#C8E6A0]/12 text-[#C8E6A0]' : 'text-white')
                  }`}
                >
                  {status === 'all' ? t('sales.allStatuses') : 
                   status === 'active' ? t('listing.active') :
                   status === 'pending_moderation' ? t('profile.onModeration') :
                   status === 'rejected' ? t('sales.rejected') :
                   status === 'deactivated' ? t('sales.deactivated') :
                   status === 'sold' ? t('listing.sold') : t('sales.allStatuses')}
                  {selectedStatus === status && (
                    <span className={`ml-2 ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}>✓</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Backdrop для категорії */}
          {isCategoryFilterOpen && (
            <div 
              className="fixed inset-0 z-[9999]"
              onClick={() => {
                setIsCategoryFilterOpen(false);
              }}
              onWheel={(e) => {
                // Предотвращаем закрытие меню при скролле фона
                e.stopPropagation();
              }}
              onTouchMove={(e) => {
                // Предотвращаем закрытие меню при скролле на мобильных
                e.stopPropagation();
              }}
            />
          )}

          {/* Меню категорії */}
          {isCategoryFilterOpen && (
            <div 
              id="category-filter-menu"
              className={`fixed rounded-xl border shadow-2xl z-[10000] max-h-[70vh] overflow-y-auto overscroll-contain ${
                isLight ? 'bg-white border-gray-200' : 'bg-[#1C1C1C] border-white/20'
              }`}
              style={{
                top: `${categoryMenuPosition.top + 8}px`,
                left: `${categoryMenuPosition.left}px`,
                width: `${categoryMenuPosition.width}px`
              }}
              onClick={(e) => e.stopPropagation()}
              onWheel={(e) => {
                // Разрешаем скролл внутри меню
                e.stopPropagation();
              }}
              onTouchMove={(e) => {
                // Разрешаем скролл на мобильных устройствах
                e.stopPropagation();
              }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (selectedCategory !== 'all') {
                    setSelectedCategory('all');
                    beginListingsReload();
                  }
                  setIsCategoryFilterOpen(false);
                  tg?.HapticFeedback.impactOccurred('light');
                }}
                className={`w-full px-4 py-3 text-left transition-colors flex items-center justify-between border-b ${
                  isLight ? 'border-gray-100' : 'border-white/10'
                } ${
                  selectedCategory === 'all'
                    ? isLight
                      ? 'bg-[#3F5331]/20 text-[#3F5331] font-semibold'
                      : 'bg-[#C8E6A0]/12 text-[#C8E6A0] font-semibold'
                    : isLight
                      ? 'text-gray-900 hover:bg-gray-50'
                      : 'text-white hover:bg-white/10'
                }`}
              >
                <span className="flex-1">{t('sales.allCategories')}</span>
                {selectedCategory === 'all' && (
                  <span className={isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}>✓</span>
                )}
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (cat.id !== selectedCategory) {
                      setSelectedCategory(cat.id);
                      beginListingsReload();
                    }
                    setIsCategoryFilterOpen(false);
                    tg?.HapticFeedback.impactOccurred('light');
                  }}
                  className={`w-full px-4 py-3 text-left transition-colors flex items-center justify-between border-b ${
                    isLight ? 'border-gray-100' : 'border-white/10'
                  } ${
                    selectedCategory === cat.id
                      ? isLight
                        ? 'bg-[#3F5331]/20 text-[#3F5331] font-semibold'
                        : 'bg-[#C8E6A0]/12 text-[#C8E6A0] font-semibold'
                      : isLight
                        ? 'text-gray-900 hover:bg-gray-50'
                        : 'text-white hover:bg-white/10'
                  }`}
                >
                  <span className="flex-1">{cat.name}</span>
                  {selectedCategory === cat.id && (
                    <span className={`flex-shrink-0 ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}>✓</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {renderUserListingCards()}
      </div>
      </>
      )}

      </div>

      {/* Кінець сторінки на «Політика» — лише відступ під fixed BottomNavigation */}
      <div
        className={`mx-4 mt-6 space-y-2.5 border-t pt-5 ${
          isLight ? 'border-gray-200' : 'border-white/10'
        }`}
        style={{
          paddingBottom:
            'calc(3.75rem + max(env(safe-area-inset-bottom, 0px), 0.5rem) + 0.5rem)',
        }}
      >
        <button
          type="button"
          onClick={() => {
            router.push(`/${lang}/subscriptions`);
            tg?.HapticFeedback?.impactOccurred?.('light');
          }}
          className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border transition-colors ${
            isLight
              ? 'border-[#3F5331]/20 bg-white hover:bg-[#E8F0E0]/50 shadow-sm'
              : 'border-[#C8E6A0]/25 bg-white/[0.04] hover:bg-white/10'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <Bell
              size={20}
              className={`shrink-0 ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}
              strokeWidth={2}
            />
            <div className="min-w-0 text-left">
              <p className={`text-sm font-semibold ${ac.pageHeading}`}>
                {t('subscriptions.title')}
              </p>
              <p className={`text-xs ${ac.mutedText}`}>{t('subscriptions.profileHint')}</p>
            </div>
          </div>
          <ChevronRight size={18} className={`shrink-0 ${ac.mutedText}`} />
        </button>

        <LanguageSwitcher tg={tg} fullWidth />

        <button
          type="button"
          onClick={() => {
            const siteUrl =
              (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_SITE_URL) ||
              'https://web.tradegrnd.com';
            if (tg?.openLink) {
              tg.openLink(siteUrl);
            } else {
              window.open(siteUrl, '_blank', 'noopener,noreferrer');
            }
            tg?.HapticFeedback?.impactOccurred('light');
          }}
          className={`w-full flex items-center justify-between px-4 py-3 bg-transparent rounded-xl border transition-colors ${
            isLight ? 'border-gray-200 hover:bg-gray-100' : 'border-white/20 hover:bg-white/10'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <Globe
              size={20}
              className={`shrink-0 ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}
              strokeWidth={2}
            />
            <span className={`font-medium ${ac.pageHeading}`}>
              {t('business.website') || 'Сайт'}
            </span>
          </div>
          <span className={`shrink-0 text-xs ${ac.mutedText}`}>web.tradegrnd.com</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const supportManager = SUPPORT_MANAGER_URL;
            if (tg && tg.openTelegramLink) {
              tg.openTelegramLink(supportManager);
              tg.HapticFeedback?.impactOccurred('medium');
            } else {
              window.location.href = supportManager;
            }
            tg?.HapticFeedback.impactOccurred('light');
          }}
          className={`w-full flex items-center justify-between px-4 py-3 bg-transparent rounded-xl border transition-colors ${
            isLight ? 'border-gray-200 hover:bg-gray-100' : 'border-white/20 hover:bg-white/10'
          }`}
        >
          <span className={`font-medium ${ac.pageHeading}`}>
            {t('menu.support') || 'Підтримка'}
          </span>
          <ChevronRight size={20} className={ac.mutedText} />
        </button>

        <button
          type="button"
          onClick={() => {
            router.push(`/${language}/faq`);
            tg?.HapticFeedback.impactOccurred('light');
          }}
          className={`w-full flex items-center justify-between px-4 py-3 bg-transparent rounded-xl border transition-colors ${
            isLight ? 'border-gray-200 hover:bg-gray-100' : 'border-white/20 hover:bg-white/10'
          }`}
        >
          <span className={`font-medium ${ac.pageHeading}`}>{t('navigation.faq')}</span>
          <ChevronRight size={20} className={ac.mutedText} />
        </button>

        <button
          type="button"
          onClick={() => {
            router.push(`/${language}/privacy`);
            tg?.HapticFeedback.impactOccurred('light');
          }}
          className={`w-full flex items-center justify-between px-4 py-3 bg-transparent rounded-xl border transition-colors ${
            isLight ? 'border-gray-200 hover:bg-gray-100' : 'border-white/20 hover:bg-white/10'
          }`}
        >
          <span className={`font-medium ${ac.pageHeading}`}>{t('privacy.title')}</span>
          <ChevronRight size={20} className={ac.mutedText} />
        </button>
      </div>
    </div>

      {/* Модальне вікно перегляду аватара */}
      {showAvatarModal && headerPhotoUrl && (
        <ImageViewModal
          isOpen={showAvatarModal}
          images={[headerPhotoUrl]}
          initialIndex={0}
          alt={isBusinessView ? (businessProfile?.businessName || t('profile.avatar')) : t('profile.avatar')}
          onClose={() => setShowAvatarModal(false)}
        />
      )}

      {/* Модальне вікно поповнення балансу */}
      {profile && (
        <TopUpBalanceModal
          isOpen={showTopUpModal}
          onClose={() => setShowTopUpModal(false)}
          telegramId={profile.telegramId}
          currentBalance={profile.balance || 0}
          onSuccess={() => {
            refetch();
            setShowTopUpModal(false);
          }}
          tg={tg}
        />
      )}

      {/* Модальне вікно редагування профілю */}
      {profile && (
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        currentFirstName={profile.firstName}
        currentLastName={profile.lastName}
        currentPhone={profile.phone}
        currentAvatar={profile.avatar}
        onSave={async (firstName, lastName, phone, avatarFile) => {
          const formData = new FormData();
          formData.append('telegramId', profile.telegramId);
          formData.append('firstName', firstName);
          formData.append('lastName', lastName);
          formData.append('phone', phone || '');
          if (avatarFile) {
            formData.append('avatar', avatarFile);
          }

          const response = await fetch('/api/user/profile/update', {
            method: 'PUT',
            body: formData,
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('Error updating profile:', errorData);
            // Throw so EditProfileModal keeps open and shows error
            throw new Error(errorData.error || 'Failed to update profile');
          }

          await refetch();
        }}
        tg={tg}
      />
      )}


      {/* Модальне вікно редагування оголошення */}
      {editingListing && profile && (
        <EditListingModal
          isOpen={!!editingListing}
          onClose={() => {
            if (!isSavingListing) {
              setEditingListing(null);
            }
          }}
          listing={editingListing}
          onSave={async (listingData) => {
            setIsSavingListing(true);
            try {
              const formData = new FormData();
              formData.append('title', listingData.title);
            formData.append('description', listingData.description);
            formData.append('price', listingData.price);
            formData.append('currency', listingData.currency || 'UAH');
            formData.append('isFree', listingData.isFree.toString());
            formData.append('category', listingData.category);
            if (listingData.subcategory) {
              formData.append('subcategory', listingData.subcategory);
            }
            formData.append('location', listingData.location);
            formData.append('condition', listingData.condition);
            formData.append('telegramId', profile.telegramId);
            formData.append('status', listingData.status || 'active');
            
            // Додаємо нові фото (File об'єкти)
            if (listingData.images && Array.isArray(listingData.images)) {
              listingData.images.forEach((image: File) => {
                if (image instanceof File) {
                  formData.append('images', image);
                }
              });
            }
            
            // Передаємо інформацію про старі зображення, які залишаються
            // imagePreviews містить шляхи до існуючих зображень
            // ВАЖЛИВО: Завжди передаємо поле existingImages, навіть якщо воно порожнє
            // Це дозволяє бекенду розрізнити "користувач видалив всі старі фото" від "поле не передано"
            if (listingData.imagePreviews && Array.isArray(listingData.imagePreviews)) {
              // Фільтруємо тільки URL (старі зображення), а не data URLs (нові)
              const existingImageUrls = listingData.imagePreviews.filter(
                (preview: string) => !preview.startsWith('data:')
              );
              
              console.log('[ProfileTab] Existing image URLs to send:', existingImageUrls.length, 'items');
              
              // Завжди передаємо поле existingImages, навіть якщо масив порожній
              // Якщо користувач видалив всі старі фото, передаємо порожній масив
              if (existingImageUrls.length > 0) {
                existingImageUrls.forEach((url: string) => {
                  formData.append('existingImages', url);
                });
              } else {
                // Передаємо порожнє поле, щоб бекенд знав, що всі старі фото видалені
                formData.append('existingImages', '');
              }
            } else {
              // Якщо imagePreviews взагалі немає, також передаємо порожнє поле
              formData.append('existingImages', '');
            }

            console.log('[ProfileTab] Updating listing with status:', listingData.status);

            // Створюємо AbortController для таймауту
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 120000); // 120 секунд (2 хвилини)

            let response;
            try {
              response = await fetch(`/api/listings/${editingListing.id}/update`, {
                method: 'PUT',
                body: formData,
                signal: controller.signal,
              });
            } catch (fetchError: any) {
              clearTimeout(timeoutId);
              
              // Перевіряємо чи це таймаут або скасування
              if (fetchError.name === 'AbortError') {
                console.warn('[ProfileTab] Request timed out, but listing may have been updated');
                showToast('Запит перевищив час очікування. Перевірте свої оголошення через кілька хвилин.', 'info');
                setEditingListing(null);
                return;
              }
              
              throw fetchError;
            }
            
            clearTimeout(timeoutId);

            const result = await response.json();
            console.log('[ProfileTab] Update response:', result);

            if (!response.ok) {
              if (result.needsPackage) {
                // Потрібно купити пакет
                showToast(t('payments.needPackage'), 'error');
                setEditingListing(null);
                // Відкриваємо модальне вікно покупки пакету
                // TODO: додати логіку відкриття модального вікна
                return;
              }
              throw new Error(result.error || 'Failed to update listing');
            }

            // Якщо потрібен вибір реклами - відкриваємо модальне вікно реклами
            // НЕ закриваємо модальне вікно редагування, воно закриється після вибору реклами
            if (result.needsPromotionSelection && result.listingId) {
              console.log('[ProfileTab] Opening promotion modal for listing:', result.listingId);
              
              // Закриваємо модальне вікно редагування перед відкриттям модального вікна реклами
              setEditingListing(null);
              
              // Отримуємо оновлене оголошення
              const listingResponse = await fetch(`/api/listings/${result.listingId}`);
              if (listingResponse.ok) {
                const updatedListing = await listingResponse.json();
                setSelectedListingForPromotion(updatedListing);
                // Система сама пропонує рекламу після активації — дозволяємо «Опублікувати без реклами»
                setPromotionOpenSource('auto');
                setShowPromotionModal(true);
              }
            } else {
              // Закриваємо модальне вікно редагування тільки якщо не потрібна реклама
              setEditingListing(null);
              
              if (result.needsModeration) {
                showToast(t('editListing.sentToModeration'), 'success');
              } else {
                showToast(t('editListing.listingUpdated'), 'success');
              }
            }
            
            // Оновлюємо список з урахуванням поточних фільтрів
            invalidateCache('bazaarListingsState');
            invalidateCache('listings:');
            await fetchListingsWithFilters(0, true);
            void refetchStats();
            
            setEditingListing(null);
            // Оновлюємо сторінку
            router.refresh();
            } catch (error) {
              console.error('[ProfileTab] Error saving listing:', error);
              showToast(t('editListing.updateError') || 'Помилка оновлення оголошення', 'error');
            } finally {
              setIsSavingListing(false);
            }
          }}
          onDelete={async () => {
            const response = await fetch(`/api/listings/${editingListing.id}/delete?telegramId=${profile.telegramId}`, {
              method: 'DELETE',
            });

            if (response.ok) {
              showToast(t('editListing.listingDeleted'), 'success');
              // Оновлюємо список з урахуванням поточних фільтрів
              invalidateCache('bazaarListingsState');
              invalidateCache('listings:');
              await fetchListingsWithFilters(0, true);
              void refetchStats();
              
              setEditingListing(null);
              // Оновлюємо сторінку
              router.refresh();
            }
          }}
          tg={tg}
        />
      )}

      {/* Модальне вікно поділу */}
      {profile && (
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        shareLink={getProfileShareLink(profile.telegramId)}
        shareText={`👤 Профіль ${profile.firstName} ${profile.lastName} в Trade Ground Marketplace`}
        tg={tg}
      />
      )}

      {/* Модальне вікно підтвердження */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
        onConfirm={async () => {
          await confirmModal.onConfirm();
        }}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        cancelText={confirmModal.cancelText}
        confirmButtonClass={confirmModal.confirmButtonClass}
        tg={tg}
      />

      {selectedListingForDistribute && profile?.telegramId && (
        <DistributeListingModal
          isOpen={showDistributeModal}
          onClose={() => {
            setShowDistributeModal(false);
            setSelectedListingForDistribute(null);
          }}
          listing={selectedListingForDistribute}
          telegramId={profile.telegramId}
          tg={tg}
          showToast={showToast}
          onOpenListing={() => {
            setShowDistributeModal(false);
            onSelectListing?.(selectedListingForDistribute);
          }}
        />
      )}

      {/* Модальне вікно реклами/апгрейду */}
      {selectedListingForPromotion && (
        <PromotionModal
          isOpen={showPromotionModal}
          onClose={() => {
            // Просто закриваємо модальне вікно без відправки на модерацію
            // Оголошення залишається в поточному статусі до явного вибору користувача
            setShowPromotionModal(false);
            setSelectedListingForPromotion(null);
            setPromotionOpenSource(null);
          }}
          listingId={selectedListingForPromotion.id}
          listingProfileType={
            selectedListingForPromotion.profileType === 'business' ? 'business' : 'personal'
          }
          currentPromotion={selectedListingForPromotion.promotionEnds && new Date(selectedListingForPromotion.promotionEnds) > new Date() ? selectedListingForPromotion.promotionType : null}
          promotionEnds={selectedListingForPromotion.promotionEnds && new Date(selectedListingForPromotion.promotionEnds) > new Date() ? selectedListingForPromotion.promotionEnds : null}
          telegramId={profile?.telegramId}
          // Кнопка «Опублікувати без реклами» повинна бути скрізь,
          // ОКРІМ випадку, коли користувач сам натиснув «Рекламувати»
          showSkipButton={promotionOpenSource !== 'manual'}
          onSelectPromotion={async (promotionType) => {
            if (promotionType) {
              // Користувач вибрав рекламу - зберігаємо і відкриваємо PaymentSummaryModal
              setSelectedPromotionType(promotionType);
              setShowPromotionModal(false);
              setShowPaymentSummaryModal(true);
              fetchUserBalance(); // Оновлюємо баланс перед показом PaymentSummaryModal
              return;
            }
            await handlePromotionSkipped();
          }}
        />
      )}

      {/* Модальне вікно підтвердження оплати */}
      {selectedListingForPromotion && selectedPromotionType && (
        <PaymentSummaryModal
          isOpen={showPaymentSummaryModal}
          onClose={() => {
            setShowPaymentSummaryModal(false);
            setSelectedPromotionType(null);
          }}
          onConfirm={handlePaymentConfirm}
          promotionType={selectedPromotionType}
          listingId={selectedListingForPromotion.id}
          listingProfileType={
            selectedListingForPromotion.profileType === 'business' ? 'business' : 'personal'
          }
          userBalance={userBalance}
          telegramId={String(profile?.telegramId || '')}
          tg={tg}
        />
      )}

      {/* Модальне вікно реактивації оголошення */}
      {selectedListingForReactivation && (
        <ReactivateListingFlow
          isOpen={showReactivateFlow}
          onClose={() => {
            setShowReactivateFlow(false);
            setSelectedListingForReactivation(null);
          }}
          listingId={selectedListingForReactivation}
          tg={tg}
          telegramId={profile?.telegramId}
          onSuccess={async () => {
            showToast(t('editListing.listingReactivated'), 'success');
            tg?.HapticFeedback.notificationOccurred('success');
            // Оновлюємо список оголошень
            await fetchListingsWithFilters(0, true);
            setShowReactivateFlow(false);
            setSelectedListingForReactivation(null);
          }}
        />
      )}

      {/* Модальне вікно реферальної програми */}
      {profile && (
        <ReferralModal
          isOpen={showReferralModal}
          onClose={() => setShowReferralModal(false)}
          telegramId={profile.telegramId}
          tg={tg}
        />
      )}

      {/* Toast сповіщення */}
      <BusinessProfileFlow
        isOpen={showBusinessFlow}
        onClose={() => {
          setShowBusinessFlow(false);
          setBusinessRenewMode(false);
          setBusinessPlanPickerMode(false);
          setBusinessEditMode(false);
          fetchBusinessProfile();
          void refreshBusinessStatus();
        }}
        onSuccess={() => {
          fetchBusinessProfile();
          void fetchBusinessStats();
          void refreshBusinessStatus();
          fetchListingsWithFilters(0, true);
          refetch();
          setBusinessRenewMode(false);
          setBusinessPlanPickerMode(false);
          setBusinessEditMode(false);
        }}
        tg={tg}
        telegramId={String(profile?.telegramId || '')}
        defaultTelegram={profile?.username ? `@${profile.username}` : ''}
        defaultPhone={profile?.phone || ''}
        renewMode={businessRenewMode}
        planPickerMode={businessPlanPickerMode}
        editMode={businessEditMode}
        existingProfile={businessProfile}
      />

      {businessProfile && (
        <>
          <BusinessSubscriptionSheet
            isOpen={showBusinessSubscriptionSheet}
            onClose={() => setShowBusinessSubscriptionSheet(false)}
            businessProfile={businessProfile}
            telegramId={String(profile.telegramId)}
            onProfileRefresh={fetchBusinessProfile}
            onChangePlan={openBusinessChangePlan}
          />
          <BusinessStatsSheet
            isOpen={showBusinessStatsSheet}
            onClose={() => setShowBusinessStatsSheet(false)}
            telegramId={profile.telegramId}
            businessStats={businessStats ?? EMPTY_BUSINESS_PROFILE_STATS}
            businessProfile={businessProfile}
          />
          <BusinessSettingsFlow
            isOpen={showBusinessSettings}
            onClose={() => setShowBusinessSettings(false)}
            onSuccess={() => {
              fetchBusinessProfile();
              void fetchBusinessStats();
              void refreshBusinessStatus();
              fetchListingsWithFilters(0, true);
              refetch();
            }}
            onDeactivated={() => {
              setProfileViewMode('personal');
              fetchBusinessProfile();
              void refreshBusinessStatus();
            }}
            tg={tg}
            telegramId={String(profile?.telegramId || '')}
            defaultTelegram={profile?.username ? `@${profile.username}` : ''}
            defaultPhone={profile?.phone || ''}
            existingProfile={businessProfile}
            rating={profile?.rating || 0}
            reviewsCount={profile?.reviewsCount || 0}
            followersCount={businessStats?.followersCount ?? 0}
          />
        </>
      )}

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </>
  );
};
