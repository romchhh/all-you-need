'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { TelegramWebApp } from '@/types/telegram';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/features/ui/hooks/useToast';
import { Toast } from '@/components/ui/Toast';
import { useHideBottomNav } from '@/features/ui/hooks/useHideBottomNav';
import { useBodyScrollLock } from '@/features/ui/hooks/useBodyScrollLock';
import { isEngineErrorMessage, toSafeListingUploadFile } from '@/utils/imageUtils';
import { resolvePaymentTelegramId } from '@/utils/paymentTelegramId';
import {
  deleteListingDraft,
  listingDraftHasContent,
  listListingDrafts,
  newListingDraftId,
  saveListingDraft,
  type ListingDraft,
} from '@/lib/listings/listingDrafts';

// Динамічні імпорти для оптимізації
const ListingPackageModal = dynamic(() => import('@/components/modals/ListingPackageModal'), { ssr: false });
const PromotionModal = dynamic(() => import('@/components/modals/PromotionModal'), { ssr: false });
const CreateListingModal = dynamic(() => import('@/components/modals/CreateListingModal').then(mod => ({ default: mod.CreateListingModal })), { ssr: false });
const PaymentSummaryModal = dynamic(() => import('@/components/modals/PaymentSummaryModal').then(mod => ({ default: mod.PaymentSummaryModal })), { ssr: false });
const AddListingHub = dynamic(() => import('@/components/listing/AddListingHub').then(mod => ({ default: mod.AddListingHub })), { ssr: false });

interface CreateListingFlowProps {
  isOpen: boolean;
  onClose: () => void;
  tg: TelegramWebApp | null;
  telegramId?: string | null;
  onSuccess?: () => void;
}

type Step = 'hub' | 'create_listing' | 'buy_package' | 'select_promotion' | 'payment_summary' | 'creating';

interface UserStatus {
  hasUsedFreeAd: boolean;
  listingPackagesBalance: number;
  paidListingsEnabled: boolean;
}

export default function CreateListingFlow({ isOpen, onClose, tg, telegramId, onSuccess }: CreateListingFlowProps) {
  const { t } = useLanguage();
  const { toast, showToast, hideToast } = useToast();
  const [step, setStep] = useState<Step>('hub');
  const [userStatus, setUserStatus] = useState<UserStatus | null>(null);
  const [createdListingId, setCreatedListingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingListingData, setPendingListingData] = useState<any>(null);
  const pendingListingDataRef = useRef<any>(null);
  const [selectedPackageType, setSelectedPackageType] = useState<string | null>(null);
  const [selectedPromotionType, setSelectedPromotionType] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'balance' | 'direct'>('balance');
  const [userBalance, setUserBalance] = useState<number>(0);
  const [drafts, setDrafts] = useState<ListingDraft[]>([]);
  const [draftsReady, setDraftsReady] = useState(false);
  const [resumeDraft, setResumeDraft] = useState<ListingDraft | null>(null);
  const activeDraftIdRef = useRef<string | null>(null);

  useHideBottomNav(isOpen && step !== 'hub');
  useBodyScrollLock(isOpen);

  // Хелпер для отримання telegramId з різних джерел
  const getTelegramId = (): string | null => {
    return resolvePaymentTelegramId(tg, telegramId || null);
  };

  const draftOwner = (): string => getTelegramId() || 'device';

  // Блокуємо скрол при відкритті модального вікна

  const reloadDrafts = useCallback(async () => {
    const owner = resolvePaymentTelegramId(tg, telegramId || null) || 'device';
    try {
      const list = await listListingDrafts(owner);
      setDrafts(list);
    } catch (error) {
      console.error('[CreateListingFlow] Failed to load drafts', error);
      setDrafts([]);
    } finally {
      setDraftsReady(true);
    }
  }, [tg, telegramId]);

  useEffect(() => {
    if (isOpen) {
      console.log('[CreateListingFlow] Modal opened, starting with hub');
      setStep('hub');
      setResumeDraft(null);
      activeDraftIdRef.current = null;
      setDraftsReady(false);
      setPendingListingData(null);
      pendingListingDataRef.current = null;
      setCreatedListingId(null);
    } else {
      console.log('[CreateListingFlow] Modal closed, resetting state');
      setStep('hub');
      setResumeDraft(null);
      activeDraftIdRef.current = null;
      setPendingListingData(null);
      pendingListingDataRef.current = null;
      setCreatedListingId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || step !== 'hub') return;
    void reloadDrafts();
  }, [isOpen, step, reloadDrafts]);

  const forgetActiveDraft = useCallback(async () => {
    const owner = resolvePaymentTelegramId(tg, telegramId || null) || 'device';
    const id = activeDraftIdRef.current;
    activeDraftIdRef.current = null;
    setResumeDraft(null);
    if (!owner || !id) return;
    try {
      await deleteListingDraft(owner, id);
    } catch (error) {
      console.error('[CreateListingFlow] Failed to delete draft', error);
    }
  }, [tg, telegramId]);

  const persistDraft = useCallback(
    async (snapshot: Omit<ListingDraft, 'id' | 'updatedAt'>) => {
      const owner = resolvePaymentTelegramId(tg, telegramId || null) || 'device';
      if (!listingDraftHasContent(snapshot)) {
        if (activeDraftIdRef.current) {
          const id = activeDraftIdRef.current;
          activeDraftIdRef.current = null;
          await deleteListingDraft(owner, id);
        }
        return;
      }
      const id = activeDraftIdRef.current ?? newListingDraftId();
      activeDraftIdRef.current = id;
      await saveListingDraft(owner, { ...snapshot, id, updatedAt: Date.now() });
    },
    [tg, telegramId]
  );

  const backToHub = useCallback(() => {
    setPendingListingData(null);
    pendingListingDataRef.current = null;
    setSelectedPromotionType(null);
    setStep('hub');
    void reloadDrafts();
  }, [reloadDrafts]);

  const checkIfNeedPackage = async (): Promise<boolean> => {
    try {
      const telegramId = getTelegramId();

      if (!telegramId) {
        console.error('[CreateListingFlow] No telegramId available');
        return false;
      }

      console.log('[CreateListingFlow] Checking if user needs to buy package, telegramId:', telegramId);

      const [settingsRes, balanceRes] = await Promise.all([
        fetch('/api/settings/public'),
        fetch(`/api/user/balance?telegramId=${telegramId}`)
      ]);

      if (!settingsRes.ok || !balanceRes.ok) {
        console.error('[CreateListingFlow] Failed to fetch settings or balance');
        return false;
      }

      const settings = await settingsRes.json();
      const balance = await balanceRes.json();
      
      const isPaidEnabled = settings.settings?.paidListingsEnabled || false;
      const hasUsedFree = balance.hasUsedFreeAd || false;
      const packagesBalance = balance.listingPackagesBalance || 0;

      console.log('[CreateListingFlow] User status:', {
        isPaidEnabled,
        hasUsedFree,
        packagesBalance,
      });

      setUserStatus({
        hasUsedFreeAd: hasUsedFree,
        listingPackagesBalance: packagesBalance,
        paidListingsEnabled: isPaidEnabled,
      });
      setUserBalance(Number(balance.balance) || 0);

      // Зберігаємо баланс користувача
      setUserBalance(balance.balance || 0);

      // Перевіряємо, чи потрібно купити пакет
      // Потрібно купити якщо: оплати ввімкнені, не перше оголошення і немає пакетів
      const needsPackage = isPaidEnabled && hasUsedFree && packagesBalance <= 0;
      
      console.log('[CreateListingFlow] Needs package:', needsPackage);
      return needsPackage;
    } catch (error) {
      console.error('[CreateListingFlow] Error checking user status:', error);
      return false;
    }
  };

  const handlePackageSelect = async (packageType: string) => {
    console.log('[CreateListingFlow] Package selected:', packageType);
    setSelectedPackageType(packageType);
    
    // Переходимо до вибору промо (без оплати поки що)
    setStep('select_promotion');
  };

  const cloneListingPayload = async (data: any) => {
    const images: File[] = Array.isArray(data?.images) ? data.images.filter(Boolean) : [];
    const allowsEmpty = data?.category === 'services_work';
    if (images.length === 0 && !allowsEmpty) {
      throw new Error(t('createListing.addPhoto') || 'Додайте хоча б одне фото');
    }

    const safeImages: File[] = [];
    for (let i = 0; i < images.length; i++) {
      safeImages.push(await toSafeListingUploadFile(images[i], i));
    }

    return { ...data, images: safeImages };
  };

  const listingErrorMessage = (error: unknown) => {
    const msg = error instanceof Error ? error.message : String(error || '');
    if (
      /did not match the expected pattern|PHOTO_UPLOAD_FAILED|At least one image is required/i.test(msg)
    ) {
      return t('createListing.photoUploadFailed') || t('createListing.errorCreating') || 'Не вдалося завантажити фото';
    }
    if (isEngineErrorMessage(msg)) {
      return t('createListing.errorCreating') || 'Помилка при створенні оголошення';
    }
    return msg || t('createListing.errorCreating') || 'Помилка при створенні оголошення';
  };

  const handleCreateListing = async (data: any) => {
    try {
      const telegramId = getTelegramId();
      if (!telegramId) {
        console.error('[CreateListingFlow] No telegramId available for creating listing');
        showToast(t('common.error'), 'error');
        return;
      }

      console.log('[CreateListingFlow] User submitted listing form, checking if package needed...');

      const cloned = await cloneListingPayload(data);
      pendingListingDataRef.current = cloned;
      setPendingListingData(cloned);
      
      // Перевіряємо, чи потрібно купити пакет
      const needsPackage = await checkIfNeedPackage();
      
      if (needsPackage) {
        // Показуємо вікно купівлі пакету
        console.log('[CreateListingFlow] Package needed, showing buy_package modal');
        console.log('[CreateListingFlow] Setting step to buy_package, NOT closing modal');
        showToast('Потрібно придбати пакет оголошень', 'info');
        setStep('buy_package');
        console.log('[CreateListingFlow] Step set to buy_package, exiting handleCreateListing');
        return;
      }

      // Якщо пакет не потрібен, переходимо до вибору промо
      console.log('[CreateListingFlow] Package not needed, showing promotion selection...');
      setStep('select_promotion');
    } catch (error: any) {
      console.error('[CreateListingFlow] Error in handleCreateListing:', error);
      showToast(listingErrorMessage(error), 'error');
      tg?.HapticFeedback.notificationOccurred('error');
    }
  };

  const createListingWithData = async (data: any, telegramId: string, promotionType: string | null, paymentMethod: 'balance' | 'direct' = 'balance') => {
    try {
      setLoading(true);
      console.log('[CreateListingFlow] Creating listing with promotion:', promotionType, 'payment method:', paymentMethod);
      
      // Показуємо індикатор завантаження одразу
      tg?.HapticFeedback.impactOccurred('light');
      
      if (promotionType && paymentMethod === 'balance') {
        showToast(t('payments.processing') || 'Списання коштів з балансу...', 'info');
      }
      
      const images: File[] = Array.isArray(data?.images) ? data.images.filter(Boolean) : [];
      const allowsEmpty = data?.category === 'services_work';
      if (images.length === 0 && !allowsEmpty) {
        throw new Error(t('createListing.addPhoto') || 'Додайте хоча б одне фото');
      }

      const compressedImages: File[] = [];
      for (let i = 0; i < images.length; i++) {
        const image = images[i];
        if (image?.type === 'image/jpeg' && /^listing-\d+-\d+\.jpg$/.test(image.name || '')) {
          compressedImages.push(image);
        } else {
          compressedImages.push(await toSafeListingUploadFile(image, i));
        }
      }

      const formData = new FormData();
      const appendField = (key: string, value: unknown) => {
        formData.append(key, value == null ? '' : String(value));
      };
      appendField('telegramId', telegramId);
      appendField('title', data.title);
      appendField('description', data.description);
      appendField('price', data.isFree || data.isNegotiable ? '0' : data.price);
      appendField('currency', data.currency || 'EUR');
      appendField('isFree', data.isFree === true);
      appendField('isNegotiable', data.isNegotiable === true);
      appendField('category', data.category);
      appendField('subcategory', data.subcategory || '');
      appendField('location', data.location);
      appendField('condition', data.condition || 'new');
      appendField('autoRenew', data.autoRenew === true);
      appendField('profileType', data.profileType === 'business' ? 'business' : 'personal');

      compressedImages.forEach((image, index) => {
        formData.append('images', image, image.name || `listing-${index}.jpg`);
      });

      // Створюємо AbortController для таймауту
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120000); // 120 секунд (2 хвилини)

      let response;
      try {
        response = await fetch('/api/listings/create', {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        });
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        
        // Перевіряємо чи це таймаут або скасування
        if (fetchError.name === 'AbortError') {
          console.warn('[CreateListingFlow] Request timed out, but listing may have been created');
          showToast('Запит перевищив час очікування. Перевірте свої оголошення через кілька хвилин.', 'info');
          
          // Чекаємо трохи і перевіряємо чи створилось оголошення
          await new Promise(resolve => setTimeout(resolve, 3000));
          
          const userListingsResponse = await fetch(`/api/listings?userId=${telegramId}&limit=1`);
          if (userListingsResponse.ok) {
            const userListingsData = await userListingsResponse.json();
            if (userListingsData.listings && userListingsData.listings.length > 0) {
              const latestListing = userListingsData.listings[0];
              // Перевіряємо чи це нове оголошення (створене менше 5 хвилин тому)
              const createdAt = new Date(latestListing.createdAt).getTime();
              const now = Date.now();
              if (now - createdAt < 5 * 60 * 1000) {
                console.log('[CreateListingFlow] Found recently created listing:', latestListing.id);
                showToast('Оголошення успішно створено!', 'success');
                await forgetActiveDraft();
                onSuccess?.();
                onClose();
                return;
              }
            }
          }
          
          throw new Error('Не вдалося створити оголошення. Спробуйте ще раз.');
        }
        
        throw fetchError;
      }
      
      clearTimeout(timeoutId);

      const result = await response.json().catch(() => ({} as { error?: string; listingId?: number }));

      console.log('[CreateListingFlow] Create listing response:', result);

      if (!response.ok) {
        throw new Error(result.error || t('createListing.errorCreating') || 'Failed to create listing');
      }

      // Отримуємо listingId - якщо його немає в результаті, чекаємо трохи і перевіряємо знову
      let listingId = result.listingId;
      
      // Якщо listingId не повернуто одразу (через асинхронне створення), чекаємо трохи
      if (!listingId) {
        console.log('[CreateListingFlow] Listing ID not in response, waiting for async creation...');
        // Чекаємо 1 секунду і перевіряємо останнє створене оголошення користувача
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Отримуємо останнє оголошення користувача
        const userListingsResponse = await fetch(`/api/listings?userId=${telegramId}&limit=1`);
        if (userListingsResponse.ok) {
          const userListingsData = await userListingsResponse.json();
          if (userListingsData.listings && userListingsData.listings.length > 0) {
            listingId = userListingsData.listings[0].id;
            console.log('[CreateListingFlow] Found listing ID:', listingId);
          }
        }
      }

      if (!listingId) {
        throw new Error('Failed to get listing ID');
      }

      console.log('[CreateListingFlow] Listing created successfully, ID:', listingId);

      // Якщо обрано промо, застосовуємо його
      if (promotionType) {
        console.log('[CreateListingFlow] Applying promotion:', promotionType, 'with method:', paymentMethod);
        const needsPayment = await applyPromotion(listingId, promotionType, telegramId, paymentMethod);
        
        // Якщо потрібна оплата через Monobank, зупиняємо флоу і чекаємо на оплату
        // applyPromotion вже виконав редирект на сторінку оплати, тому просто виходимо
        if (needsPayment) {
          console.log('[CreateListingFlow] Payment required - redirecting to payment page (already done in applyPromotion)');
          // Не закриваємо модальне вікно і не показуємо додаткові повідомлення
          // Редирект вже виконано в applyPromotion
          return; // НЕ показуємо повідомлення про відправку на модерацію, бо оплата ще не завершена
        }
        
        // Після успішної оплати реклами з балансу, статус вже змінився на pending_moderation
        // Відправка на модерацію відбудеться автоматично після обробки зображень на бекенді
        console.log('[CreateListingFlow] Promotion paid from balance, images processing and moderation submission will happen asynchronously');
        
        // Показуємо повідомлення тільки якщо оплата завершена (не needsPayment)
        showToast(t('createListing.listingSentToModeration') || 'Оголошення відправлено на модерацію', 'success');
        tg?.HapticFeedback.notificationOccurred('success');
        await forgetActiveDraft();
        onSuccess?.();
        onClose();
      } else {
        // Якщо реклама не обрана, оголошення вже створене зі статусом pending_moderation
        // Відправка на модерацію відбудеться автоматично після обробки зображень на бекенді
        console.log('[CreateListingFlow] No promotion selected, images processing and moderation submission will happen asynchronously');
        
        showToast(t('createListing.listingSentToModeration') || 'Оголошення відправлено на модерацію', 'success');
        tg?.HapticFeedback.notificationOccurred('success');
        await forgetActiveDraft();
        onSuccess?.();
        onClose();
      }
    } catch (error: any) {
      console.error('[CreateListingFlow] Error creating listing:', error);
      const message = listingErrorMessage(error);
      showToast(message, 'error');
      tg?.HapticFeedback.notificationOccurred('error');
      const wrapped = new Error(message);
      (wrapped as any).alreadyToasted = true;
      throw wrapped;
    } finally {
      setLoading(false);
    }
  };

  const applyPromotion = async (listingId: number, promotionType: string, telegramId: string, paymentMethod: 'balance' | 'direct'): Promise<boolean> => {
    try {
      console.log('[CreateListingFlow] Applying promotion - START', { listingId, promotionType, telegramId, paymentMethod });
      
      // Показуємо індикатор завантаження при списанні коштів за рекламу
      if (paymentMethod === 'balance') {
        showToast(t('payments.processing') || 'Списання коштів за рекламу...', 'info');
      }
      
      const requestBody = {
        telegramId,
        listingId,
        promotionType,
        paymentMethod,
      };
      
      console.log('[CreateListingFlow] Request body:', requestBody);

      const response = await fetch('/api/listings/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      console.log('[CreateListingFlow] Response status:', response.status, response.ok);

      const data = await response.json();
      console.log('[CreateListingFlow] Response data:', data);

      if (!response.ok) {
        console.error('[CreateListingFlow] Failed to apply promotion - ERROR:', data);
        showToast(data.error || 'Помилка застосування промо', 'error');
        tg?.HapticFeedback.notificationOccurred('error');
        throw new Error(data.error || 'Failed to apply promotion'); // КРИТИЧНО: Кидаємо помилку, щоб зупинити флоу
      }

      console.log('[CreateListingFlow] Promotion applied successfully');
      console.log('[CreateListingFlow] Checking payment requirements:', {
        paymentRequired: data.paymentRequired,
        hasPageUrl: !!data.pageUrl,
        pageUrl: data.pageUrl
      });
      
      // Якщо потрібна оплата через Monobank, редіректимо на сторінку оплати
      if (data.paymentRequired && data.pageUrl) {
        console.log('[CreateListingFlow] ✅ PAYMENT REQUIRED - Redirecting to payment page:', data.pageUrl);
        
        tg?.HapticFeedback.notificationOccurred('success');
        showToast(t('payments.paymentInfo'), 'info');
        
        // Відкриваємо посилання на оплату всередині WebApp (не закриваємо його)
        // Використовуємо window.location.href для відкриття в тому ж вікні
        window.location.href = data.pageUrl;
        
        console.log('[CreateListingFlow] ✅ RETURNING TRUE - Should stop flow');
        return true; // Зупиняємо флоу - чекаємо на оплату
      }
      
      console.log('[CreateListingFlow] No payment required, continuing flow');
      return false; // Оплата пройшла успішно з балансу, продовжуємо
    } catch (error) {
      console.error('[CreateListingFlow] CRITICAL Error applying promotion:', error);
      throw error; // Перекидаємо помилку вище, щоб зупинити весь флоу
    }
  };

  const submitToModeration = async (listingId: number, telegramId: string) => {
    const response = await fetch(`/api/listings/${listingId}/submit-moderation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telegramId }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to submit listing for moderation');
    }

    console.log('[CreateListingFlow] Listing submitted to moderation successfully');
  };

  const handlePromotionSelect = async (promotionType: string | null, paymentMethod?: 'balance' | 'direct') => {
    console.log('[CreateListingFlow] Promotion selected:', promotionType, 'paymentMethod:', paymentMethod);
    setSelectedPromotionType(promotionType);

    if (promotionType) {
      setStep('payment_summary');
      return;
    }

    const telegramId = getTelegramId();
    const data = pendingListingDataRef.current || pendingListingData;
    if (!telegramId) {
      console.error('[CreateListingFlow] Skip create: no telegramId');
      showToast(t('common.error'), 'error');
      throw new Error(t('common.error') || 'Missing telegramId');
    }
    if (!data) {
      console.error('[CreateListingFlow] Skip create: no pending listing data');
      showToast(t('createListing.fillAllFields') || t('common.error'), 'error');
      setStep('create_listing');
      throw new Error('Missing listing data');
    }

    console.log('[CreateListingFlow] No promotion selected, creating listing without ads');
    await createListingWithData(data, telegramId, null);
  };

  const handlePaymentConfirm = async (paymentMethod: 'balance' | 'direct') => {
    const telegramId = getTelegramId();
    const data = pendingListingDataRef.current || pendingListingData;
    if (!telegramId || !data) {
      showToast(t('common.error'), 'error');
      throw new Error(t('common.error') || 'Missing telegramId');
    }

    // Зберігаємо обраний метод оплати
    setSelectedPaymentMethod(paymentMethod);

    try {
      // Спочатку оплачуємо пакет (якщо потрібен)
      if (selectedPackageType) {
        console.log('[CreateListingFlow] Purchasing package:', selectedPackageType, 'method:', paymentMethod);
        const packageRes = await fetch('/api/listings/packages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            telegramId,
            packageType: selectedPackageType,
            paymentMethod,
          }),
        });

        const packageData = await packageRes.json();

        if (!packageRes.ok) {
          throw new Error(packageData.error || t('payments.purchaseError') || 'Failed to purchase package');
        }

        if (packageData.paymentRequired && packageData.pageUrl) {
          tg?.HapticFeedback.notificationOccurred('success');
          showToast(t('payments.paymentInfo'), 'info');
          
          // Відкриваємо посилання на оплату всередині WebApp (не закриваємо його)
          // Використовуємо window.location.href для відкриття в тому ж вікні
          window.location.href = packageData.pageUrl;
          return;
        }
      }

      // Створюємо оголошення з обраною промо та методом оплати
      await createListingWithData(data, telegramId, selectedPromotionType, paymentMethod);
    } catch (error: any) {
      console.error('[CreateListingFlow] Error in payment flow:', error);
      if (!error?.alreadyToasted) {
        showToast(listingErrorMessage(error), 'error');
        tg?.HapticFeedback.notificationOccurred('error');
      }
      throw error;
    }
  };

  console.log('[CreateListingFlow] Render check - isOpen:', isOpen, 'loading:', loading, 'step:', step);

  if (!isOpen) {
    console.log('[CreateListingFlow] Not rendering - modal is closed');
    return null;
  }

  // Показуємо лоадер тільки якщо йде завантаження
  if (loading) {
    console.log('[CreateListingFlow] Showing loading screen');
    return (
      <div 
        className="fixed inset-0 z-[100001] flex items-center justify-center"
        style={{
          background: 'radial-gradient(ellipse 80% 100% at 20% 0%, rgba(63, 83, 49, 0.15) 0%, transparent 40%), radial-gradient(ellipse 80% 100% at 80% 100%, rgba(63, 83, 49, 0.15) 0%, transparent 40%), #000000'
        }}
      >
        <div className="text-center px-6">
          {/* Елегантний спіннер */}
          <div className="relative w-14 h-14 mx-auto mb-6">
            {/* Фон кільце */}
            <div className="absolute inset-0 rounded-full" style={{ border: '2px solid rgba(63, 83, 49, 0.1)' }}></div>
            {/* Анімоване кільце з градієнтом */}
            <div 
              className="absolute inset-0 rounded-full animate-spin"
              style={{ 
                border: '2px solid transparent',
                borderTop: '2px solid #3F5331',
                borderRight: '2px solid rgba(211, 241, 167, 0.3)',
                animationDuration: '1s',
                animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            ></div>
          </div>
          
          {/* Текст завантаження */}
          <p className="text-base font-medium text-white/95 mb-0.5">
            {t('createListing.creating') || 'Створення...'}
          </p>
          <p className="text-xs text-white/40 font-light">
            {t('common.loading')}
          </p>
        </div>
      </div>
    );
  }

  console.log('[CreateListingFlow] Rendering, current step:', step);

  return (
    <>
      {/* Loading overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[99999] flex items-center justify-center">
          <div className="bg-[#000000] rounded-2xl border-2 border-white p-6 max-w-sm w-full mx-4">
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-[#3F5331] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-white text-center font-medium">
                {t('payments.processing') || 'Обробка платежу...'}
              </p>
              <p className="text-white/70 text-sm text-center">
                {t('payments.pleaseWait') || 'Будь ласка, зачекайте'}
              </p>
            </div>
          </div>
        </div>
      )}

      {step === 'hub' && (
        <AddListingHub
          drafts={drafts}
          draftsReady={draftsReady}
          tg={tg}
          telegramId={getTelegramId()}
          onClose={onClose}
          onCreate={() => {
            activeDraftIdRef.current = null;
            setResumeDraft(null);
            setStep('create_listing');
          }}
          onResume={(draft) => {
            activeDraftIdRef.current = draft.id;
            setResumeDraft(draft);
            setStep('create_listing');
          }}
          onDelete={(id) => {
            setDrafts((prev) => prev.filter((draft) => draft.id !== id));
            if (activeDraftIdRef.current === id) activeDraftIdRef.current = null;
            void deleteListingDraft(draftOwner(), id).catch((error) => {
              console.error('[CreateListingFlow] Failed to delete draft', error);
            });
          }}
        />
      )}

      {step === 'buy_package' && (
        <ListingPackageModal
          isOpen={true}
          onClose={backToHub}
          onSelectPackage={(packageType) => handlePackageSelect(packageType)}
          telegramId={getTelegramId() || undefined}
        />
      )}

      {step === 'create_listing' && (
        <CreateListingModal
          key={resumeDraft?.id ?? 'new'}
          isOpen={true}
          onClose={backToHub}
          onSave={handleCreateListing}
          onPersistDraft={persistDraft}
          resumeDraft={resumeDraft}
          tg={tg}
        />
      )}

      {step === 'select_promotion' && (
        <PromotionModal
          isOpen={true}
          onClose={() => {
            console.log('[CreateListingFlow] PromotionModal closed — back to drafts');
            backToHub();
          }}
          onSelectPromotion={handlePromotionSelect}
          listingId={null}
          listingProfileType={
            pendingListingData?.profileType === 'business' ||
            pendingListingDataRef.current?.profileType === 'business'
              ? 'business'
              : 'personal'
          }
          telegramId={getTelegramId() || undefined}
        />
      )}

      {step === 'payment_summary' && (
        <PaymentSummaryModal
          isOpen={true}
          onClose={backToHub}
          onConfirm={handlePaymentConfirm}
          packageType={selectedPackageType}
          promotionType={selectedPromotionType}
          listingProfileType={
            pendingListingData?.profileType === 'business' ||
            pendingListingDataRef.current?.profileType === 'business'
              ? 'business'
              : 'personal'
          }
          userBalance={userBalance}
          telegramId={getTelegramId() || undefined}
          tg={tg}
        />
      )}

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
        layerClassName="fixed inset-x-0 top-[max(4.5rem,env(safe-area-inset-top))] z-[100050] flex justify-center px-3 pointer-events-none animate-slide-down"
      />
    </>
  );
}
