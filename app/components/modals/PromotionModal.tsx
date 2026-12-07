'use client';

import { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useHideBottomNav } from '@/features/ui/hooks/useHideBottomNav';
import { useBodyScrollLock } from '@/features/ui/hooks/useBodyScrollLock';
import { trackAnalytics } from '@/utils/analyticsClient';
import { ANALYTICS_EVENTS, ANALYTICS_EVENT_GROUPS } from '@/constants/analyticsEvents';

interface Promotion {
  type: string;
  price: number;
  duration: number;
  badge?: string;
}

type PromotionQuote = {
  basePrice: number;
  price: number;
  discounted: boolean;
  discountPercent: number | null;
  kind: 'paid' | 'credit';
  creditType?: 'highlight' | 'top';
};

interface PromotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPromotion: (promotionType: string | null, paymentMethod?: 'balance' | 'direct') => void;
  listingId?: number | null;
  /** personal — без Business-знижки; business — з тарифом. */
  listingProfileType?: 'personal' | 'business' | null;
  telegramId?: string;
  // Опціональні пропси для сумісності (не використовуються, але дозволяють передавати)
  currentPromotion?: string | null;
  promotionEnds?: string | null;
  showSkipButton?: boolean;
}

const PROMOTIONS: Promotion[] = [
  { type: 'highlighted', price: 1.5, duration: 7 },
  { type: 'top_category', price: 2.0, duration: 7 },
  { type: 'vip', price: 4.5, duration: 7, badge: 'recommended' },
];

export default function PromotionModal({
  isOpen,
  onClose,
  onSelectPromotion,
  listingId,
  listingProfileType = null,
  telegramId,
  currentPromotion,
  promotionEnds,
  showSkipButton = true,
}: PromotionModalProps) {
  const { t } = useLanguage();
  const { isLight } = useTheme();
  useHideBottomNav(isOpen);
  useBodyScrollLock(isOpen);
  const [selectedPromotion, setSelectedPromotion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activePromotions, setActivePromotions] = useState<string[]>([]);
  const [activePromotionEnds, setActivePromotionEnds] = useState<string | null>(null);
  const [quotesByType, setQuotesByType] = useState<Record<string, PromotionQuote>>({});

  // Завантажуємо активні реклами для оголошення
  useEffect(() => {
    if (isOpen && listingId) {
      fetch(`/api/listings/promotions?listingId=${listingId}`)
        .then(res => res.json())
        .then(data => {
          if (data.activePromotions) {
            setActivePromotions(data.activePromotions);
            setActivePromotionEnds(data.promotionEnds);
          }
        })
        .catch(err => {
          console.error('Error fetching active promotions:', err);
          // Fallback на старий спосіб
          if (currentPromotion) {
            setActivePromotions([currentPromotion]);
            if (promotionEnds) {
              setActivePromotionEnds(promotionEnds);
            }
          }
        });
    } else {
      setActivePromotions([]);
      setActivePromotionEnds(null);
    }
  }, [isOpen, listingId, currentPromotion, promotionEnds]);

  // Business-знижка / кредити — лише для оголошень Business-профілю
  useEffect(() => {
    if (!isOpen || !telegramId) {
      setQuotesByType({});
      return;
    }
    let cancelled = false;
    Promise.all(
      PROMOTIONS.map(async (promo) => {
        const params = new URLSearchParams({
          quote: '1',
          telegramId: String(telegramId),
          promotionType: promo.type,
        });
        if (listingId != null) params.set('listingId', String(listingId));
        if (listingProfileType === 'business' || listingProfileType === 'personal') {
          params.set('profileType', listingProfileType);
        }
        const res = await fetch(`/api/listings/promotions?${params}`);
        if (!res.ok) return [promo.type, null] as const;
        const data = await res.json();
        return [promo.type, (data?.quote as PromotionQuote) || null] as const;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        const next: Record<string, PromotionQuote> = {};
        for (const [type, quote] of entries) {
          if (quote) next[type] = quote;
        }
        setQuotesByType(next);
      })
      .catch((err) => {
        if (!cancelled) console.error('[PromotionModal] quotes', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, telegramId, listingId, listingProfileType]);

  const businessDiscountPercent = useMemo(() => {
    for (const quote of Object.values(quotesByType)) {
      if (quote.discounted && quote.discountPercent) return quote.discountPercent;
    }
    return null;
  }, [quotesByType]);

  useEffect(() => {
    if (!isOpen) return;
    trackAnalytics({
      eventName: ANALYTICS_EVENTS.promotionView,
      eventGroup: ANALYTICS_EVENT_GROUPS.monetization,
      telegramId: telegramId,
      entityType: 'listing',
      entityId: listingId ? String(listingId) : undefined,
    });
  }, [isOpen, listingId, telegramId]);

  // Перевіряємо чи активна реклама (для сумісності зі старим кодом)
  const isPromotionActive = currentPromotion && promotionEnds 
    ? new Date(promotionEnds) > new Date() 
    : false;
  
  // Перевіряємо чи конкретний тип реклами активний
  const isPromotionTypeActive = (promoType: string): boolean => {
    return activePromotions.includes(promoType) || 
           (currentPromotion === promoType && isPromotionActive);
  };

  // Функція для форматування залишкового часу
  const getTimeRemaining = (endsAt: string): string => {
    const now = new Date();
    const ends = new Date(endsAt);
    const diff = ends.getTime() - now.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) {
      if (days === 1) {
        return `1 ${t('profile.day') || 'день'}`;
      } else if (days <= 4) {
        return `${days} ${t('profile.days') || 'дні'}`;
      } else {
        return `${days} ${t('profile.days') || 'днів'}`;
      }
    } else if (hours > 0) {
      return `${hours} ${hours === 1 ? t('common.hour') : t('common.hours')}`;
    }
    return t('common.soon');
  };

  // Блокуємо скрол при відкритті модального вікна

  const handleSelectPromotion = async () => {
    if (!selectedPromotion) return;

    trackAnalytics({
      eventName: ANALYTICS_EVENTS.promotionSelect,
      eventGroup: ANALYTICS_EVENT_GROUPS.monetization,
      telegramId: telegramId,
      entityType: 'listing',
      entityId: listingId ? String(listingId) : undefined,
      metadata: { promotionType: selectedPromotion },
    });

    setLoading(true);
    try {
      await Promise.resolve(onSelectPromotion(selectedPromotion));
    } catch {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await Promise.resolve(onSelectPromotion(null));
    } catch {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const overlayClass = isLight ? 'bg-black/35 backdrop-blur-sm' : 'bg-black/50 backdrop-blur-sm';
  const cardShell = isLight
    ? 'bg-white border-gray-200/90 shadow-xl ring-1 ring-black/[0.06]'
    : 'bg-[#000000] border-white';
  const headerBar = isLight
    ? 'bg-white border-b border-gray-200/90'
    : 'bg-[#000000] border-b border-white/20';
  const titleClass = isLight ? 'text-gray-900' : 'text-white';
  const mutedClass = isLight ? 'text-gray-600' : 'text-white/70';
  const closeBtnClass = isLight ? 'text-gray-500 hover:text-gray-900' : 'text-white/70 hover:text-white';
  const accentText = isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]';
  const footerBar = isLight
    ? 'bg-white border-t border-gray-200/90'
    : 'bg-[#000000] border-t border-white/20';

  return (
    <div 
      className={`fixed inset-0 z-[99999] flex items-center justify-center px-4 ${overlayClass}`}
      style={{
        touchAction: 'none',
        paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
      }}
      onTouchMove={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
    >
      <div 
        className={`relative z-[100000] flex h-[80dvh] max-h-[80dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 ${cardShell}`}
        onTouchMove={(e) => {
          // Дозволяємо скрол тільки всередині контенту модального вікна
          const target = e.currentTarget;
          const content = target.querySelector('[data-scrollable]') as HTMLElement;
          if (content && content.contains(e.target as Node)) {
            // Дозволяємо скрол всередині контенту
            return;
          }
          // Блокуємо скрол поза контентом
          e.stopPropagation();
        }}
      >
        {/* Header */}
        <div className={`flex-shrink-0 px-6 py-4 ${headerBar}`}>
          <div className="flex items-center justify-between">
            <h2 className={`text-xl font-bold ${titleClass}`}>
              {t('promotions.title')}
            </h2>
            <button
              onClick={onClose}
              className={`transition-colors ${closeBtnClass}`}
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className={`text-sm mt-2 ${mutedClass}`}>
            {t('promotions.description')}
          </p>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-4" data-scrollable>
          {businessDiscountPercent != null && (
            <div
              className={
                isLight
                  ? 'p-3 rounded-xl bg-[#3F5331]/10 border border-[#3F5331]/30'
                  : 'p-3 rounded-xl bg-[#C8E6A0]/10 border border-[#C8E6A0]/40'
              }
            >
              <p className={`text-sm font-semibold ${accentText}`}>
                {t('promotions.businessDiscountBanner', {
                  percent: String(businessDiscountPercent),
                })}
              </p>
            </div>
          )}

          {/* Інформація про активну рекламу */}
          {activePromotions.length > 0 && (
            <div
              className={
                isLight
                  ? 'mb-4 p-4 rounded-xl bg-[#3F5331]/8 border-2 border-[#3F5331]/35'
                  : 'mb-4 p-4 rounded-xl bg-[#C8E6A0]/08 border-2 border-[#C8E6A0]/55'
              }
            >
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className={`font-semibold ${accentText}`}>{t('sales.promotion')}:</span>
                {activePromotions.map((promoType) => (
                  <div
                    key={promoType}
                    className={
                      isLight
                        ? 'px-2.5 py-1 bg-[#C8E6A0] text-[#1a1a1a] text-xs font-bold rounded whitespace-nowrap'
                        : 'px-2.5 py-1 bg-[#C8E6A0] text-[#0f1408] text-xs font-bold rounded whitespace-nowrap'
                    }
                  >
                    {promoType === 'vip' ? 'VIP' : promoType === 'top_category' ? 'TOP' : t('promotions.highlighted')}
                  </div>
                ))}
              </div>
              {activePromotionEnds && (
                <p className={`text-sm ${mutedClass}`}>
                  {t('common.activeUntil') || 'Активна до'}: {getTimeRemaining(activePromotionEnds)}
                </p>
              )}
            </div>
          )}

          {/* Типи реклами */}
          {PROMOTIONS.map((promo) => {
            const isCurrentPromotion = isPromotionTypeActive(promo.type);
            // Для highlighted та top_category - якщо обидві вже активні, то обидві кнопки неактивні
            // Для інших типів - якщо вже активний, то неактивний
            const hasBothHighlightedAndTop = isPromotionTypeActive('highlighted') && isPromotionTypeActive('top_category');
            const isDisabled = isCurrentPromotion || 
              (promo.type === 'highlighted' && hasBothHighlightedAndTop) ||
              (promo.type === 'top_category' && hasBothHighlightedAndTop);
            const quote = quotesByType[promo.type];
            const displayPrice = quote?.kind === 'credit' ? 0 : quote?.price ?? promo.price;
            const showDiscount =
              Boolean(quote?.discounted) &&
              quote?.basePrice != null &&
              quote.basePrice > displayPrice;
            
            return (
            <button
              key={promo.type}
              onClick={() => !isDisabled && setSelectedPromotion(promo.type)}
              disabled={isDisabled}
              className={`w-full text-left rounded-xl p-5 border-2 transition-all ${
                isDisabled
                  ? isLight
                    ? 'border-gray-200/90 bg-gray-100/70 opacity-60 cursor-not-allowed'
                    : 'border-white/10 bg-[#1C1C1C]/50 opacity-50 cursor-not-allowed'
                  : selectedPromotion === promo.type
                  ? isLight
                    ? 'border-[#C8E6A0] bg-[#C8E6A0]/10 shadow-lg scale-[1.02]'
                    : 'border-[#C8E6A0] bg-[#C8E6A0]/12 shadow-lg scale-[1.02]'
                  : isLight
                  ? 'border-gray-200/90 bg-gray-50/90 hover:border-[#3F5331]/35 hover:bg-white'
                  : 'border-white/20 bg-[#1C1C1C] hover:border-white/40 hover:bg-white/5'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center border ${
                        isLight ? 'bg-white border-gray-200' : 'bg-[#1C1C1C] border-white/20'
                      }`}
                    >
                      {promo.type === 'highlighted' && (
                        <svg
                          className={`w-6 h-6 ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                        </svg>
                      )}
                      {promo.type === 'top_category' && (
                        <svg
                          className={`w-6 h-6 ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                        </svg>
                      )}
                      {promo.type === 'vip' && (
                        <svg
                          className={`w-6 h-6 ${isLight ? 'text-[#3F5331]' : 'text-[#C8E6A0]'}`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                        </svg>
                      )}
                    </div>
                    <div>
                      <h3 className={`font-bold text-lg ${titleClass}`}>
                        {t(`promotions.${promo.type}`)}
                      </h3>
                      {promo.badge && (
                        <span
                          className={
                            isLight
                              ? 'text-xs px-2 py-0.5 rounded-full font-medium bg-[#3F5331]/12 text-[#3F5331] border border-[#3F5331]/25'
                              : 'text-xs px-2 py-0.5 rounded-full font-medium bg-[#C8E6A0]/12 text-[#C8E6A0] border border-[#C8E6A0]/35'
                          }
                        >
                          {t(`promotions.${promo.badge}`)}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <p className={`text-sm mb-3 ${mutedClass}`}>
                    {t(`promotions.${promo.type}Desc`)}
                  </p>
                  
                  <div
                    className={
                      isLight
                        ? 'rounded-lg p-3 mb-3 border border-gray-200/90 bg-gray-50/90'
                        : 'bg-[#000000] rounded-lg p-3 mb-3 border border-white/20'
                    }
                  >
                    <p className={`text-xs whitespace-pre-line leading-relaxed ${mutedClass}`}>
                      {t(`promotions.${promo.type}Features`)}
                    </p>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      {isDisabled ? (
                        <>
                          <p className={`text-sm font-semibold ${accentText}`}>
                            {t('common.active') || 'Активна'}
                          </p>
                          <p className={`text-xs ${mutedClass}`}>
                            {hasBothHighlightedAndTop && (promo.type === 'highlighted' || promo.type === 'top_category')
                              ? t('promotions.bothActive') || 'Обидві реклами вже активні'
                              : t('common.cannotBuySame') || 'Не можна купити поки активна'}
                          </p>
                        </>
                      ) : quote?.kind === 'credit' ? (
                        <>
                          <p className={`text-2xl font-bold ${accentText}`}>
                            0€
                          </p>
                          <p className={`text-xs ${mutedClass}`}>
                            {t('promotions.freeWithCredit')}
                          </p>
                          <p className={`text-xs line-through opacity-60 ${mutedClass}`}>
                            {t('promotions.wasPrice')}: {(quote.basePrice ?? promo.price).toFixed(1)}€
                          </p>
                          <p className={`text-xs ${mutedClass}`}>
                            {t('promotions.duration')}
                          </p>
                        </>
                      ) : showDiscount ? (
                        <>
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <p className={`text-2xl font-bold ${accentText}`}>
                              {displayPrice.toFixed(1)}€
                            </p>
                            <p className={`text-sm line-through opacity-60 ${mutedClass}`}>
                              {(quote?.basePrice ?? promo.price).toFixed(1)}€
                            </p>
                            {quote?.discountPercent != null && (
                              <span
                                className={
                                  isLight
                                    ? 'text-xs font-bold px-1.5 py-0.5 rounded bg-[#3F5331]/15 text-[#3F5331]'
                                    : 'text-xs font-bold px-1.5 py-0.5 rounded bg-[#C8E6A0]/20 text-[#C8E6A0]'
                                }
                              >
                                −{quote.discountPercent}%
                              </span>
                            )}
                          </div>
                          <p className={`text-xs ${mutedClass}`}>
                            {t('promotions.priceWithDiscount')} · {t('promotions.duration')}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className={`text-2xl font-bold ${accentText}`}>
                            {displayPrice.toFixed(1)}€
                          </p>
                          <p className={`text-xs ${mutedClass}`}>
                            {t('promotions.duration')}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                
                {!isDisabled && (
                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ml-3 ${
                    selectedPromotion === promo.type
                      ? isLight
                        ? 'border-[#C8E6A0] bg-[#C8E6A0]'
                        : 'border-[#C8E6A0] bg-[#C8E6A0]'
                      : isLight
                        ? 'border-gray-400'
                        : 'border-white/30'
                  }`}>
                    {selectedPromotion === promo.type && (
                      <svg className={`w-4 h-4 ${isLight ? 'text-white' : 'text-[#0f1408]'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                )}
              </div>
            </button>
          );
          })}
        </div>

        {/* Footer */}
        <div
          className={`flex-shrink-0 space-y-2 px-6 py-4 ${footerBar}`}
          style={{
            paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <button
            type="button"
            onClick={handleSelectPromotion}
            disabled={!selectedPromotion || loading}
            className={`w-full py-4 rounded-xl font-semibold transition-all ${
              !selectedPromotion || loading
                ? isLight
                  ? 'bg-gray-200 cursor-not-allowed text-gray-500'
                  : 'bg-white/20 cursor-not-allowed text-white/50'
                : 'bg-[#C8E6A0] text-[#1a1a1a] hover:opacity-90 active:opacity-80 shadow-lg hover:shadow-xl'
            }`}
          >
            {loading ? t('common.loading') : t('common.continue')}
          </button>
          
          {showSkipButton && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void handleSkip();
              }}
              disabled={loading}
              className={
                isLight
                  ? 'w-full py-3 rounded-xl font-semibold text-gray-900 bg-transparent border border-gray-300 hover:bg-gray-100/90 transition-all flex items-center justify-center gap-2'
                  : 'w-full py-3 rounded-xl font-semibold text-white bg-transparent border border-white/20 hover:bg-white/10 transition-all flex items-center justify-center gap-2'
              }
            >
              {loading ? (
                <span>{t('common.loading')}</span>
              ) : (
                <>
              <span>{t('promotions.noPromotion')}</span>
              <span 
                className="px-2 py-0.5 bg-[#C8E6A0] text-[#1a1a1a] text-xs font-bold rounded whitespace-nowrap inline-block"
                style={{ transform: 'rotate(-8deg)' }}
              >
                {t('common.free') || 'Free'}
              </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
