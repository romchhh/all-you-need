import type { Lang } from '@/lib/i18n';

export function isPublicListingStatus(status: string | null | undefined): boolean {
  return status === 'active' || status === 'approved';
}

export function isListingExpired(expiresAt: string | Date | null | undefined): boolean {
  if (!expiresAt) return false;
  const ts = typeof expiresAt === 'string' ? new Date(expiresAt).getTime() : expiresAt.getTime();
  return Number.isFinite(ts) && ts <= Date.now();
}

export function isPubliclyVisible(listing: {
  status: string;
  expiresAt?: string | Date | null;
}): boolean {
  return isPublicListingStatus(listing.status) && !isListingExpired(listing.expiresAt);
}

export function formatListingStatus(status: string | null | undefined, lang: Lang): string {
  const uk = lang === 'uk';
  switch (status) {
    case 'active':
    case 'approved':
      return uk ? 'Активне' : 'Активное';
    case 'pending_moderation':
      return uk ? 'На модерації' : 'На модерации';
    case 'sold':
      return uk ? 'Продано' : 'Продано';
    case 'deactivated':
    case 'hidden':
      return uk ? 'Зняте' : 'Снято';
    case 'rejected':
      return uk ? 'Відхилено' : 'Отклонено';
    case 'expired':
      return uk ? 'Закінчилось' : 'Истекло';
    default:
      return status || '—';
  }
}

export function isPromotionActive(
  promotionType: string | null | undefined,
  promotionEnds?: string | Date | null,
): boolean {
  if (!promotionType) return false;
  if (!promotionEnds) return false;
  const ts = typeof promotionEnds === 'string' ? new Date(promotionEnds).getTime() : promotionEnds.getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

export function catalogPromoRank(
  promotionType: string | null | undefined,
  promotionEnds?: string | Date | null,
): number {
  if (!isPromotionActive(promotionType, promotionEnds)) return 2;
  const key = (promotionType || '').toLowerCase();
  if (key.includes('vip') || key.includes('highlight')) return 0;
  if (key.includes('top')) return 1;
  return 2;
}

export function formatPromotionLabel(
  promotionType: string | null | undefined,
  lang: Lang,
  promotionEnds?: string | Date | null,
): string | null {
  if (!promotionType) return null;
  if (promotionEnds !== undefined && !isPromotionActive(promotionType, promotionEnds)) return null;
  const uk = lang === 'uk';
  const key = promotionType.toLowerCase();
  if (key.includes('top')) return uk ? 'ТОП' : 'ТОП';
  if (key.includes('highlight') || key.includes('vip')) return 'VIP';
  if (key.includes('urgent') || key.includes('hot')) return uk ? 'Терміново' : 'Срочно';
  return uk ? 'Реклама' : 'Реклама';
}
