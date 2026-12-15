/** Client-safe payment constants (Mini App + bot channel parity). */

export const PACKAGE_PRICES = {
  pack_3: { count: 3, price: 5.0 },
  pack_5: { count: 5, price: 8.0 },
  pack_10: { count: 10, price: 15.0 },
  pack_30: { count: 30, price: 30.0 },
} as const;

export const PROMOTION_PRICES = {
  highlighted: { price: 1.5, duration: 7 },
  top_category: { price: 2.0, duration: 7 },
  vip: { price: 4.5, duration: 7 },
} as const;

/** Channel publication tariffs (bot create_listing_handlers parity). */
export const CHANNEL_TARIFF_PRICES = {
  standard: 0,
  highlighted: 1.5,
  pinned_12h: 2.5,
  pinned_24h: 4.5,
  story: 5.0,
} as const;

export const CHANNEL_REFRESH_PRICE = 1.5;

export type PackageType = keyof typeof PACKAGE_PRICES;
export type PromotionType = keyof typeof PROMOTION_PRICES;
export type ChannelTariff = keyof typeof CHANNEL_TARIFF_PRICES;
export type PaymentMethod = 'balance' | 'direct';

export function isValidPackageType(type: string): type is PackageType {
  return type in PACKAGE_PRICES;
}

export function isValidPromotionType(type: string): type is PromotionType {
  return type in PROMOTION_PRICES;
}

export function isValidChannelTariff(type: string): type is ChannelTariff {
  return type in CHANNEL_TARIFF_PRICES;
}

export function sumChannelTariffs(selected: string[]): number {
  let total = 0;
  for (const key of selected) {
    if (isValidChannelTariff(key)) total += CHANNEL_TARIFF_PRICES[key];
  }
  return total;
}
