'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Send,
  Copy,
  Loader2,
  Plus,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Share2,
  Users,
  Bookmark,
  ExternalLink,
} from 'lucide-react';
import { formatMemberCount } from '@/lib/share/formatMemberCount';
import { Listing } from '@/types';
import { TelegramWebApp } from '@/types/telegram';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useBodyScrollLock } from '@/features/ui/hooks/useBodyScrollLock';
import { useHideBottomNav } from '@/features/ui/hooks/useHideBottomNav';
import {
  buildDefaultChatListingText,
  withMarketplaceLink,
  withoutMarketplaceLink,
} from '@/lib/share/buildChatListingText';
import { buildListingImageUrl, resolveListingCardImageUrl } from '@/lib/listings/imageUrl';
import { CachedListingImage } from '@/components/listing/CachedListingImage';
import { getCurrencySymbol } from '@/utils/currency';
import type { ShareChatItem } from '@/lib/share/shareChatQuery';
import {
  foldCityKey,
  formatCityFilterLabel,
  listingCityKeyFromLocation,
} from '@/lib/city/cityNormalization';
import { getCategories } from '@/constants/categories';
import {
  canUseShareMessage,
  openShareGroupChat,
} from '@/lib/share/openShareGroup';
import {
  clearDistributeResume,
  peekDistributeResume,
  saveDistributeResume,
} from '@/lib/share/distributeResume';

function chatRowKey(chat: ShareChatItem): string {
  if (chat.parserKey) return `parser:${chat.parserKey}`;
  if (chat.isCustom) return `custom:${chat.id}`;
  return `catalog:${chat.id}`;
}

interface DistributeListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  listing: Listing;
  telegramId: string;
  tg: TelegramWebApp | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  /** Відкрити картку оголошення; після повернення модалку можна відновити з sessionStorage. */
  onOpenListing?: () => void;
}

type GroupsTab = 'recommended' | 'mine';

export function DistributeListingModal({
  isOpen,
  onClose,
  listing,
  telegramId,
  tg,
  showToast,
  onOpenListing,
}: DistributeListingModalProps) {
  const { t, language } = useLanguage();
  const { isLight } = useTheme();
  useBodyScrollLock(isOpen);
  useHideBottomNav(isOpen);

  const lang = language === 'ru' ? 'ru' : 'uk';
  const categories = useMemo(() => getCategories(t), [t]);

  const [step, setStep] = useState<1 | 2>(1);
  const [chatText, setChatText] = useState('');
  const [includeListingLink, setIncludeListingLink] = useState(true);
  const [selectedPhotoPath, setSelectedPhotoPath] = useState<string | null>(null);
  const [loadingChats, setLoadingChats] = useState(false);
  const [chats, setChats] = useState<ShareChatItem[]>([]);
  const [groupsTab, setGroupsTab] = useState<GroupsTab>('recommended');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sending, setSending] = useState(false);
  const [sharingNative, setSharingNative] = useState(false);
  const [showAddChat, setShowAddChat] = useState(false);
  const [otherWaysOpen, setOtherWaysOpen] = useState(false);
  const [newChatTitle, setNewChatTitle] = useState('');
  const [newChatLink, setNewChatLink] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [savingChatKey, setSavingChatKey] = useState<string | null>(null);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const addChatFormRef = useRef<HTMLDivElement>(null);
  const step2ScrollRef = useRef<HTMLDivElement>(null);
  const hydratedOpenRef = useRef(false);
  const wasOpenRef = useRef(false);
  const skipPersistOnCloseRef = useRef(false);
  const chatsRequestRef = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Клавіатура Telegram WebView перекриває fixed-модалку — підлаштовуємо висоту
  useEffect(() => {
    if (!isOpen) {
      setKeyboardInset(0);
      setViewportHeight(0);
      return;
    }
    const vv = window.visualViewport;
    const sync = () => {
      const vh = vv?.height ?? window.innerHeight;
      const inset = Math.max(
        0,
        Math.round(window.innerHeight - vh - (vv?.offsetTop || 0))
      );
      setViewportHeight(Math.round(vh));
      setKeyboardInset(inset > 60 ? inset : 0);
    };
    sync();
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [isOpen]);

  const scrollAddChatIntoView = useCallback(() => {
    window.setTimeout(() => {
      const form = addChatFormRef.current;
      const scroller = step2ScrollRef.current;
      if (!form || !scroller) {
        form?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      const formTop = form.offsetTop - 12;
      scroller.scrollTo({ top: Math.max(0, formTop), behavior: 'smooth' });
    }, 280);
  }, []);

  useEffect(() => {
    if (showAddChat && groupsTab === 'mine' && step === 2) {
      scrollAddChatIntoView();
    }
  }, [showAddChat, groupsTab, step, scrollAddChatIntoView, keyboardInset]);

  const imageUrl = useMemo(() => resolveListingCardImageUrl(listing), [listing]);
  const listingPhotoPaths = useMemo(() => {
    const raw =
      listing.images && listing.images.length > 0
        ? listing.images.filter(Boolean)
        : listing.image
          ? [listing.image]
          : [];
    return raw.filter((path) => Boolean(buildListingImageUrl(path)));
  }, [listing]);
  const photoPaths = useMemo(
    () => (selectedPhotoPath ? [selectedPhotoPath] : []),
    [selectedPhotoPath]
  );
  const photoIndexes = useMemo(() => {
    if (!selectedPhotoPath) return [] as number[];
    const idx = listingPhotoPaths.indexOf(selectedPhotoPath);
    return idx >= 0 ? [idx] : [];
  }, [selectedPhotoPath, listingPhotoPaths]);
  const shareMessageReady = canUseShareMessage(tg);

  const defaultText = useMemo(
    () =>
      buildDefaultChatListingText(
        {
          id: listing.id,
          title: listing.title,
          description: listing.description,
          price: listing.price,
          currency: listing.currency,
          isFree: listing.isFree,
          location: listing.location,
          negotiableLabel: t('common.negotiable'),
          freeLabel: t('common.free'),
        },
        lang
      ),
    [listing, lang, t]
  );

  useEffect(() => {
    if (!isOpen) {
      hydratedOpenRef.current = false;
      setHydrated(false);
      return;
    }
    // Лише один раз на відкриття — інакше зміна defaultText/photoPaths зтирає правки
    if (hydratedOpenRef.current) return;
    hydratedOpenRef.current = true;

    const resume = peekDistributeResume(listing.id);
    if (resume) {
      setStep(resume.step === 2 ? 2 : 1);
      setChatText(resume.chatText || defaultText);
      setIncludeListingLink(resume.includeListingLink !== false);
      const resumed =
        Array.isArray(resume.photoPaths) && resume.photoPaths.length > 0
          ? resume.photoPaths.find((path) => listingPhotoPaths.includes(path)) || null
          : null;
      setSelectedPhotoPath(resumed || listingPhotoPaths[0] || null);
      setGroupsTab(resume.groupsTab || 'recommended');
      setCityFilter(resume.cityFilter || '');
      setCategoryFilter(resume.categoryFilter || 'all');
      clearDistributeResume();
    } else {
      setStep(1);
      setChatText(defaultText);
      setIncludeListingLink(true);
      setSelectedPhotoPath(listingPhotoPaths[0] || null);
      setGroupsTab('recommended');
      setCategoryFilter(listing.category || 'all');
      setCityFilter('');
    }
    setShowAddChat(false);
    setOtherWaysOpen(false);
    setHydrated(true);
  }, [isOpen, listing.id, defaultText, listingPhotoPaths]);

  const persistResume = useCallback(
    (nextStep: 1 | 2 = step) => {
      saveDistributeResume({
        listingId: listing.id,
        step: nextStep,
        chatText,
        includeListingLink,
        photoPaths,
        groupsTab,
        cityFilter,
        categoryFilter,
      });
    },
    [listing.id, step, chatText, includeListingLink, photoPaths, groupsTab, cityFilter, categoryFilter]
  );

  // Soft-close (картка / share / Back): зберігаємо чернетку. Явний X — clear у handleClose.
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      skipPersistOnCloseRef.current = false;
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    if (skipPersistOnCloseRef.current) {
      skipPersistOnCloseRef.current = false;
      return;
    }
    if (!chatText.trim() && !selectedPhotoPath) return;
    saveDistributeResume({
      listingId: listing.id,
      step,
      chatText,
      includeListingLink,
      photoPaths,
      groupsTab,
      cityFilter,
      categoryFilter,
    });
  }, [
    isOpen,
    listing.id,
    step,
    chatText,
    includeListingLink,
    photoPaths,
    selectedPhotoPath,
    groupsTab,
    cityFilter,
    categoryFilter,
  ]);

  const loadChats = useCallback(async () => {
    const requestId = ++chatsRequestRef.current;
    setLoadingChats(true);
    try {
      const params = new URLSearchParams({
        telegramId,
        listingId: String(listing.id),
        category: groupsTab === 'mine' ? 'all' : categoryFilter,
      });
      // Порожній фільтр = місто оголошення на сервері. «Усі міста» лише після явного вибору.
      // «Мої групи» — без фільтра міста, щоб обрані не зникали.
      const cityParam = groupsTab === 'mine' ? '__all__' : cityFilter || '';
      if (cityParam) params.set('city', cityParam);
      const res = await fetch(`/api/share-chats?${params.toString()}`);
      const data = await res.json();
      if (requestId !== chatsRequestRef.current) return;
      if (!res.ok) throw new Error(data.error || 'failed');
      setChats(data.chats || []);
      if (
        groupsTab === 'recommended' &&
        cityFilter === '' &&
        data.defaults?.city &&
        data.defaults.city !== '__all__'
      ) {
        setCityFilter(data.defaults.city);
      }
    } catch {
      if (requestId !== chatsRequestRef.current) return;
      showToast(t('distribute.loadChatsError'), 'error');
    } finally {
      if (requestId === chatsRequestRef.current) setLoadingChats(false);
    }
  }, [telegramId, listing.id, categoryFilter, cityFilter, groupsTab, showToast, t]);

  useEffect(() => {
    if (isOpen && hydrated && step === 2) {
      void loadChats();
    }
  }, [isOpen, hydrated, step, loadChats]);

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of chats) {
      if (c.cityKey) set.add(c.cityKey);
    }
    if (cityFilter) set.add(cityFilter);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [chats, cityFilter]);

  const listingCityFold = useMemo(() => {
    const fromFilter =
      cityFilter && cityFilter !== '__all__' ? foldCityKey(cityFilter) : '';
    if (fromFilter) return fromFilter;
    const fromListing = listingCityKeyFromLocation(listing.location || '');
    return fromListing ? foldCityKey(fromListing) : '';
  }, [cityFilter, listing.location]);

  const listingCategoryId = useMemo(
    () => String(listing.category || categoryFilter || '').trim(),
    [listing.category, categoryFilter]
  );

  const visibleChats = useMemo(() => {
    const list =
      groupsTab === 'mine'
        ? chats.filter((c) => c.isSaved || c.isCustom)
        : chats.filter((c) => !c.isCustom);

    const score = (c: ShareChatItem) => {
      let s = Number(c.relevance) || 0;
      const chatCity = c.cityKey ? foldCityKey(c.cityKey) : '';
      if (listingCityFold && chatCity && chatCity === listingCityFold) s += 500;
      if (
        listingCategoryId &&
        listingCategoryId !== 'all' &&
        c.categorySlug &&
        c.categorySlug === listingCategoryId
      ) {
        s += 200;
      }
      if (c.isSaved) s += 40;
      s += Math.min(80, Math.log10((c.memberCount || 0) + 1) * 20);
      return s;
    };

    return [...list].sort((a, b) => score(b) - score(a) || a.title.localeCompare(b.title));
  }, [chats, groupsTab, listingCityFold, listingCategoryId]);

  const toggleListingLink = (on: boolean) => {
    setIncludeListingLink(on);
    setChatText((prev) =>
      on
        ? withMarketplaceLink(prev, listing.id, lang)
        : withoutMarketplaceLink(prev, listing.id, lang)
    );
    tg?.HapticFeedback?.selectionChanged();
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(chatText);
      showToast(t('distribute.copied'), 'success');
      tg?.HapticFeedback?.notificationOccurred('success');
      return true;
    } catch {
      showToast(t('distribute.copyError'), 'error');
      return false;
    }
  };

  const sendToBot = async () => {
    if (!chatText.trim()) {
      showToast(t('distribute.editText'), 'info');
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`/api/listings/${listing.id}/distribute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegramId,
          chatText,
          mode: 'bot',
          catalogChatIds: [],
          customChatIds: [],
          parserGroupKeys: [],
          lang,
          photoPaths,
          photoIndexes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      showToast(t('distribute.sentToBot'), 'success');
      tg?.HapticFeedback?.notificationOccurred('success');
    } catch {
      showToast(t('distribute.sendError'), 'error');
    } finally {
      setSending(false);
    }
  };

  const shareViaTelegramNative = async () => {
    if (!shareMessageReady) {
      showToast(t('distribute.shareNativeUnavailable'), 'info');
      return;
    }
    setSharingNative(true);
    try {
      const res = await fetch(`/api/listings/${listing.id}/prepare-share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telegramId, chatText, photoPaths, photoIndexes }),
      });
      const data = await res.json();
      if (!res.ok || !data.preparedMessageId) {
        throw new Error(data.error || 'prepare_failed');
      }
      // Ховаємо нашу модалку ДО нативного листа — інакше preview + наш overlay
      // роздувають вікно і кнопки «Выбрать получателей» важко натиснути.
      persistResume(2);
      onClose();
      window.setTimeout(() => {
        tg?.shareMessage?.(String(data.preparedMessageId), (sent) => {
          if (sent) {
            clearDistributeResume();
            showToast(t('distribute.shareNativeSent'), 'success');
            tg?.HapticFeedback?.notificationOccurred('success');
          }
        });
      }, 80);
    } catch {
      showToast(t('distribute.shareNativeError'), 'error');
    } finally {
      setSharingNative(false);
    }
  };

  const toggleSaved = async (item: ShareChatItem, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const key = chatRowKey(item);
    if (savingChatKey === key) return;

    const prevSaved = Boolean(item.isSaved);
    const nextSaved = !prevSaved;
    setSavingChatKey(key);
    // Оптимістично: вкл = заповнена закладка, повторне натискання = зняти
    setChats((list) =>
      list.map((c) => (chatRowKey(c) === key ? { ...c, isSaved: nextSaved } : c))
    );
    try {
      const body: Record<string, unknown> = {
        action: 'toggle_saved',
        telegramId,
      };
      if (item.parserKey || item.isCustom) {
        if (item.parserKey) body.parserKey = item.parserKey;
        body.inviteLink = item.inviteLink;
        body.title = item.title;
        body.language = lang;
      } else {
        body.catalogChatId = item.id;
      }
      const res = await fetch('/api/share-chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'fail');
      const isSaved = Boolean(data.isSaved);
      setChats((list) =>
        list.map((c) => (chatRowKey(c) === key ? { ...c, isSaved } : c))
      );
      tg?.HapticFeedback?.selectionChanged();
      showToast(
        isSaved ? t('distribute.addedToMine') : t('distribute.removedFromMine'),
        'success'
      );
    } catch {
      setChats((list) =>
        list.map((c) =>
          chatRowKey(c) === key ? { ...c, isSaved: prevSaved } : c
        )
      );
      showToast(t('distribute.saveError'), 'error');
    } finally {
      setSavingChatKey(null);
    }
  };

  /** Лише відкрити групу (вступ / перегляд) — без вікна пересилання. */
  const openGroupOnly = async (item: ShareChatItem) => {
    if (!item.inviteLink) {
      showToast(t('distribute.noInviteLink'), 'error');
      return;
    }
    tg?.HapticFeedback?.impactOccurred('light');
    const result = openShareGroupChat(item.inviteLink, '', tg);
    if (result.mode === 'prefill') {
      showToast(t('distribute.groupOpened'), 'success');
      return;
    }
    showToast(t('distribute.groupOpened'), 'info');
  };

  /** Переслати оголошення: нативне вікно або бот + підказка обрати цю групу. */
  const forwardToGroup = async (item: ShareChatItem) => {
    if (!item.inviteLink) {
      showToast(t('distribute.noInviteLink'), 'error');
      return;
    }
    tg?.HapticFeedback?.impactOccurred('light');
    showToast(t('distribute.pickGroupInShare', { name: item.title }), 'info');

    if (shareMessageReady) {
      await shareViaTelegramNative();
      return;
    }

    if (selectedPhotoPath) {
      await sendToBot();
    } else {
      await copyText();
    }
  };

  const addCustomChat = async () => {
    try {
      const res = await fetch('/api/share-chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_custom',
          telegramId,
          title: newChatTitle,
          inviteLink: newChatLink,
          language: lang,
        }),
      });
      if (!res.ok) throw new Error('fail');
      setNewChatTitle('');
      setNewChatLink('');
      setShowAddChat(false);
      setGroupsTab('mine');
      await loadChats();
      showToast(t('distribute.chatAdded'), 'success');
    } catch {
      showToast(t('distribute.addChatError'), 'error');
    }
  };

  const handleOpenListing = () => {
    persistResume(step);
    tg?.HapticFeedback?.impactOccurred('light');
    if (onOpenListing) {
      onOpenListing();
      return;
    }
    // Вже на картці (ListingDetail) — ховаємо модалку; батько відновить через resume
    onClose();
  };

  const handleClose = () => {
    skipPersistOnCloseRef.current = true;
    clearDistributeResume();
    onClose();
  };

  const goToStep1 = () => {
    setStep(1);
    setOtherWaysOpen(false);
    tg?.HapticFeedback?.impactOccurred('light');
  };

  if (!isOpen || !mounted) return null;

  const keyboardOpen = keyboardInset > 60;
  const panelMaxPx =
    viewportHeight > 0
      ? Math.min(720, Math.round(viewportHeight * (keyboardOpen ? 0.98 : 0.92)))
      : undefined;

  const panel = isLight
    ? 'bg-white text-gray-900 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-gray-200 flex flex-col shadow-xl overflow-hidden'
    : 'bg-[#0d0d0d] text-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-white/10 flex flex-col shadow-xl overflow-hidden';

  const priceLabel = listing.isFree
    ? t('common.free')
    : `${listing.price}${getCurrencySymbol(listing.currency)}`;

  const muted = isLight ? 'text-gray-600' : 'text-white/65';
  const inputCls = isLight
    ? 'bg-white border-gray-200 text-gray-900'
    : 'bg-black/40 border-white/15 text-white';
  const fieldCls = isLight
    ? 'bg-white border-gray-300 text-gray-900 caret-gray-900 placeholder:text-gray-400'
    : 'bg-[#2a2a2a] border-white/30 text-white caret-white placeholder:text-white/50';
  const footerBg = isLight ? 'bg-white border-gray-200' : 'bg-[#0d0d0d] border-white/10';
  const selectIconCls = isLight ? 'text-gray-700' : 'text-white/80';

  const modal = (
    <div
      className="fixed inset-0 z-[99990] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className={`${panel} h-[min(92vh,720px)] max-h-[92vh]`}
        style={
          panelMaxPx
            ? { height: panelMaxPx, maxHeight: panelMaxPx }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-start gap-2.5 px-4 pt-4 pb-3 border-b border-white/10 shrink-0">
          {step === 2 ? (
            <button
              type="button"
              onClick={goToStep1}
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                isLight
                  ? 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                  : 'bg-white/10 text-white hover:bg-white/15'
              }`}
              aria-label={t('distribute.backToStep1')}
            >
              <ChevronLeft size={20} />
            </button>
          ) : (
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                isLight ? 'bg-[#3F5331]/15 text-[#3F5331]' : 'bg-[#C8E6A0]/15 text-[#C8E6A0]'
              }`}
            >
              <Send size={16} />
            </div>
          )}
          <div className="flex-1 min-w-0 pr-9">
            <h2 className="text-[15px] sm:text-base font-bold leading-snug break-words">
              {t('distribute.title')}
            </h2>
            <p className={`text-[11px] mt-1 leading-snug ${muted}`}>
              {t('distribute.subtitleHero')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="absolute right-2.5 top-2.5 p-2 rounded-full opacity-70 hover:opacity-100"
            aria-label={t('common.close')}
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-4 pt-3 shrink-0 space-y-2">
          <button
            type="button"
            onClick={handleOpenListing}
            className={`w-full flex gap-3 items-center p-2.5 rounded-2xl text-left transition active:scale-[0.99] ${
              isLight ? 'bg-gray-50 hover:bg-gray-100' : 'bg-white/5 hover:bg-white/10'
            }`}
          >
            <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-black/20">
              {imageUrl ? (
                <CachedListingImage src={imageUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs opacity-50">
                  📦
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm truncate">{listing.title}</div>
              <div className={`text-xs truncate ${muted}`}>
                {priceLabel} · {listing.location}
              </div>
            </div>
            <ChevronRight size={18} className="opacity-40 shrink-0" />
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              <StepDot active={step === 1} done={step > 1} label="1" isLight={isLight} />
              <span
                className={`text-[11px] font-semibold ${
                  step === 1
                    ? isLight
                      ? 'text-gray-900'
                      : 'text-white'
                    : muted
                }`}
              >
                {t('distribute.step1Short')}
              </span>
            </div>
            <div className={`flex-1 h-px ${isLight ? 'bg-gray-200' : 'bg-white/15'}`} />
            <div className="flex items-center gap-1.5 shrink-0">
              <StepDot active={step === 2} done={false} label="2" isLight={isLight} />
              <span
                className={`text-[11px] font-semibold ${
                  step === 2
                    ? isLight
                      ? 'text-gray-900'
                      : 'text-white'
                    : muted
                }`}
              >
                {t('distribute.step2Short')}
              </span>
            </div>
          </div>
        </div>

        {step === 1 ? (
          <div className="overflow-y-auto flex-1 px-4 py-3 space-y-3 min-h-0">
            {listingPhotoPaths.length > 0 ? (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide opacity-70">
                  {t('distribute.photosTitle')}
                </label>
                <p className={`text-[11px] mt-1 ${muted}`}>{t('distribute.photosHint')}</p>
                <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                  {listingPhotoPaths.map((path) => {
                    const src = buildListingImageUrl(path);
                    const selected = selectedPhotoPath === path;
                    return (
                      <button
                        key={path}
                        type="button"
                        onClick={() => {
                          setSelectedPhotoPath(path);
                          tg?.HapticFeedback?.selectionChanged();
                        }}
                        className={`relative w-[4.75rem] shrink-0 rounded-xl overflow-hidden ring-2 transition ${
                          selected
                            ? 'ring-[#C8E6A0] shadow-[0_0_0_1px_rgba(200,230,160,0.7)]'
                            : isLight
                              ? 'ring-transparent opacity-80'
                              : 'ring-white/10 opacity-75'
                        }`}
                        aria-pressed={selected}
                        aria-label={
                          selected
                            ? t('distribute.photoSelected')
                            : t('distribute.photosTitle')
                        }
                      >
                        <div className="h-[4.75rem] w-[4.75rem] bg-black/20">
                          {src ? (
                            <CachedListingImage
                              src={src}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        {selected ? (
                          <span className="absolute bottom-1 left-1 right-1 rounded-md bg-[#C8E6A0] px-1 py-0.5 text-center text-[9px] font-bold leading-tight text-[#1a1a1a]">
                            ✓
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide opacity-70">
                {t('distribute.editText')}
              </label>
              <p className={`text-[11px] mt-1 ${muted}`}>{t('distribute.editTextHint')}</p>
            </div>
            <textarea
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              rows={8}
              className={`w-full rounded-2xl p-3 text-sm border resize-none min-h-[140px] ${inputCls}`}
            />
            <button
              type="button"
              role="switch"
              aria-checked={includeListingLink}
              onClick={() => toggleListingLink(!includeListingLink)}
              className={`w-full flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-left ${
                isLight ? 'border-gray-200 bg-white' : 'border-white/15 bg-white/5'
              }`}
            >
              <span className="text-sm font-medium">{t('distribute.addListingLink')}</span>
              <span
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  includeListingLink ? 'bg-[#C8E6A0]' : isLight ? 'bg-gray-300' : 'bg-white/20'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    includeListingLink ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          </div>
        ) : (
          <div
            ref={step2ScrollRef}
            className="flex flex-col flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 gap-2.5"
            style={{
              paddingBottom: keyboardOpen
                ? Math.max(24, keyboardInset * 0.15)
                : 8,
            }}
          >
            {!keyboardOpen ? (
              <div className="shrink-0">
                <p className="text-sm font-semibold">{t('distribute.prepareGroupsTitle')}</p>
                <p className={`text-xs leading-snug mt-1 ${muted}`}>
                  {t('distribute.prepareGroupsHint')}
                </p>
              </div>
            ) : null}

            <div
              className={`flex p-1 rounded-xl shrink-0 ${isLight ? 'bg-gray-100' : 'bg-white/10'}`}
            >
              <TabBtn
                active={groupsTab === 'recommended'}
                onClick={() => setGroupsTab('recommended')}
                label={t('distribute.tabRecommended')}
                isLight={isLight}
              />
              <TabBtn
                active={groupsTab === 'mine'}
                onClick={() => setGroupsTab('mine')}
                label={t('distribute.tabMine')}
                isLight={isLight}
              />
            </div>

            {groupsTab === 'recommended' && !keyboardOpen ? (
              <div className="flex items-stretch gap-2 shrink-0 w-full">
                <FilterSelect
                  value={cityFilter || '__all__'}
                  onChange={(value) => setCityFilter(value === '__all__' ? '__all__' : value)}
                  faceClass={inputCls}
                  iconClass={selectIconCls}
                  options={[
                    { value: '__all__', label: t('distribute.allCities') },
                    ...cityOptions
                      .filter((c) => c && c !== '__all__')
                      .map((c) => ({
                        value: c,
                        label: formatCityFilterLabel(c) || c,
                      })),
                  ]}
                />
                <FilterSelect
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  faceClass={inputCls}
                  iconClass={selectIconCls}
                  options={[
                    { value: 'all', label: t('distribute.allCategories') },
                    ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
                  ]}
                />
              </div>
            ) : null}

            {groupsTab === 'mine' ? (
              <button
                type="button"
                onClick={() => setShowAddChat((v) => !v)}
                className={`w-full shrink-0 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold border border-dashed ${
                  isLight ? 'border-gray-300 text-gray-700' : 'border-white/20 text-white/80'
                }`}
              >
                <Plus size={14} />
                {t('distribute.addYourChat')}
              </button>
            ) : null}

            {groupsTab === 'mine' && showAddChat ? (
              <div
                ref={addChatFormRef}
                className={`shrink-0 space-y-2 p-3 rounded-2xl sticky top-0 z-[3] ${
                  isLight ? 'bg-gray-100' : 'bg-[#1c1c1c]'
                }`}
              >
                <input
                  value={newChatTitle}
                  onChange={(e) => setNewChatTitle(e.target.value)}
                  onFocus={scrollAddChatIntoView}
                  enterKeyHint="next"
                  autoComplete="off"
                  placeholder={t('distribute.chatNamePlaceholder')}
                  className={`w-full rounded-xl px-3 py-3 text-base border ${fieldCls}`}
                />
                <input
                  value={newChatLink}
                  onChange={(e) => setNewChatLink(e.target.value)}
                  onFocus={scrollAddChatIntoView}
                  enterKeyHint="done"
                  autoComplete="off"
                  inputMode="url"
                  placeholder={t('distribute.chatLinkPlaceholder')}
                  className={`w-full rounded-xl px-3 py-3 text-base border ${fieldCls}`}
                />
                <button
                  type="button"
                  onClick={() => void addCustomChat()}
                  className="w-full py-2.5 rounded-xl bg-[#C8E6A0] text-[#1a1a1a] font-semibold text-sm"
                >
                  {t('common.save')}
                </button>
              </div>
            ) : null}

            {!(groupsTab === 'mine' && showAddChat && keyboardOpen) ? (
              <div
                className={`rounded-2xl border ${
                  keyboardOpen ? 'min-h-0' : 'min-h-[180px] flex-1'
                } ${
                  isLight ? 'border-gray-200 bg-gray-50/50' : 'border-white/10 bg-black/20'
                }`}
              >
                {loadingChats ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="animate-spin" size={28} />
                  </div>
                ) : visibleChats.length === 0 ? (
                  <p className={`text-sm text-center py-8 px-4 ${muted}`}>
                    {groupsTab === 'mine'
                      ? t('distribute.noMineChats')
                      : t('distribute.noChatsFound')}
                  </p>
                ) : (
                  <ul className={`divide-y ${isLight ? 'divide-gray-100' : 'divide-white/5'}`}>
                    {visibleChats.map((chat) => {
                      const rowKey = chatRowKey(chat);
                      const saving = savingChatKey === rowKey;
                      const btnCls = isLight
                        ? 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
                        : 'border-white/15 bg-white/5 text-white hover:bg-white/10';
                      return (
                        <li key={rowKey} className="p-3.5">
                          <div className="flex items-start gap-3">
                            <ChatRowAvatar title={chat.title} avatarUrl={chat.avatarUrl} />
                            <div className="flex-1 min-w-0">
                              <div
                                className={`font-semibold text-sm truncate ${
                                  isLight ? 'text-gray-900' : 'text-white'
                                }`}
                              >
                                {chat.title}
                              </div>
                              <div
                                className={`flex items-center gap-2 text-xs min-w-0 mt-0.5 ${
                                  isLight ? 'text-gray-600' : 'text-white/70'
                                }`}
                              >
                                {chat.memberCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 shrink-0 font-medium">
                                    <Users size={12} className="opacity-80" aria-hidden />
                                    {formatMemberCount(chat.memberCount)}
                                  </span>
                                ) : null}
                                <span className="truncate">
                                  {chat.subtitle || chat.cityKey || ''}
                                </span>
                              </div>
                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void openGroupOnly(chat)}
                                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${btnCls}`}
                                >
                                  <ExternalLink size={14} />
                                  {t('distribute.openGroup')}
                                </button>
                                <button
                                  type="button"
                                  disabled={sharingNative || sending}
                                  onClick={() => void forwardToGroup(chat)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-transparent bg-[#C8E6A0] px-2.5 py-1.5 text-xs font-semibold text-[#1a1a1a] disabled:opacity-60"
                                >
                                  {sharingNative || sending ? (
                                    <Loader2 size={14} className="animate-spin" />
                                  ) : (
                                    <Share2 size={14} />
                                  )}
                                  {t('distribute.forwardToGroup')}
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={(e) => void toggleSaved(chat, e)}
                                  className={`ml-auto p-2 rounded-full disabled:opacity-60 ${
                                    chat.isSaved
                                      ? isLight
                                        ? 'text-gray-900'
                                        : 'text-white'
                                      : isLight
                                        ? 'text-gray-400 hover:text-gray-700'
                                        : 'text-white/40 hover:text-white/80'
                                  }`}
                                  aria-label={
                                    chat.isSaved
                                      ? t('distribute.unsaveChat')
                                      : t('distribute.saveChat')
                                  }
                                  aria-pressed={chat.isSaved}
                                >
                                  <Bookmark
                                    size={18}
                                    fill={chat.isSaved ? 'currentColor' : 'none'}
                                    strokeWidth={chat.isSaved ? 2.25 : 2}
                                  />
                                </button>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        )}

        <div
          className={`shrink-0 border-t flex gap-2 px-4 pt-3 relative z-[2] ${footerBg} ${
            keyboardOpen ? 'hidden' : ''
          }`}
          style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={handleClose}
                className={`flex-1 py-3 rounded-2xl font-semibold border-2 ${
                  isLight ? 'border-gray-300 text-gray-800' : 'border-white/25 text-white'
                }`}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-[1.5] py-3 rounded-2xl font-semibold bg-[#C8E6A0] text-[#1a1a1a] flex items-center justify-center gap-2"
              >
                {t('distribute.continue')}
                <ChevronRight size={18} />
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-2 w-full">
              <button
                type="button"
                disabled={sharingNative}
                onClick={() => void shareViaTelegramNative()}
                className="w-full py-3.5 rounded-2xl font-semibold bg-[#C8E6A0] text-[#1a1a1a] flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {sharingNative ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Share2 size={18} />
                )}
                {t('distribute.forwardToTelegram')}
              </button>
              <button
                type="button"
                onClick={() => setOtherWaysOpen((v) => !v)}
                className={`w-full py-2 text-sm font-medium flex items-center justify-center gap-1 ${muted}`}
              >
                {t('distribute.otherWays')}
                <ChevronDown
                  size={16}
                  className={`transition-transform ${otherWaysOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {otherWaysOpen ? (
                <div className="flex flex-col gap-2 pb-1">
                  <button
                    type="button"
                    onClick={() => void copyText()}
                    className={`w-full py-2.5 rounded-xl font-semibold text-sm border-2 flex items-center justify-center gap-2 ${
                      isLight ? 'border-gray-300 text-gray-800' : 'border-white/20 text-white'
                    }`}
                  >
                    <Copy size={16} />
                    {t('distribute.copy')}
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void sendToBot()}
                    className={`w-full py-2.5 rounded-xl font-semibold text-sm border-2 flex items-center justify-center gap-2 disabled:opacity-60 ${
                      isLight ? 'border-gray-300 text-gray-800' : 'border-white/20 text-white'
                    }`}
                  >
                    {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    {t('distribute.saveInBot')}
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

function StepDot({
  active,
  done,
  label,
  isLight,
}: {
  active: boolean;
  done: boolean;
  label: string;
  isLight: boolean;
}) {
  const on = active || done;
  return (
    <span
      className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ${
        on
          ? 'bg-[#C8E6A0] text-[#1a1a1a]'
          : isLight
            ? 'bg-gray-200 text-gray-500'
            : 'bg-white/10 text-white/50'
      }`}
    >
      {label}
    </span>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
  faceClass,
  iconClass,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  faceClass: string;
  iconClass: string;
}) {
  const label = options.find((option) => option.value === value)?.label ?? '';
  return (
    <div className="relative min-w-0 flex-1">
      <div
        className={`pointer-events-none flex h-10 w-full items-center rounded-xl border pl-3 pr-9 text-xs ${faceClass}`}
      >
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      </div>
      <ChevronDown
        size={16}
        className={`pointer-events-none absolute right-2.5 top-1/2 z-20 -translate-y-1/2 ${iconClass}`}
        aria-hidden
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  label,
  isLight,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  isLight: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
        active
          ? 'bg-[#C8E6A0] text-[#1a1a1a] shadow-sm'
          : isLight
            ? 'text-gray-600'
            : 'text-white/60'
      }`}
    >
      {label}
    </button>
  );
}

function ChatRowAvatar({ title, avatarUrl }: { title: string; avatarUrl?: string | null }) {
  const letter = title.charAt(0).toUpperCase();
  const [broken, setBroken] = useState(false);
  const showImg = Boolean(avatarUrl) && !broken;

  return (
    <div className="w-11 h-11 rounded-full overflow-hidden bg-gradient-to-br from-[#3F5331] to-[#C8E6A0] flex items-center justify-center text-sm font-bold text-white shrink-0">
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl!}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
        />
      ) : (
        letter
      )}
    </div>
  );
}
