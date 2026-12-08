import { describe, expect, it } from 'vitest';
import {
  isBusinessSourcedPricing,
  pricingSourceFromBusinessQuote,
} from '@/lib/business/businessPersonalRules';

describe('businessPersonalRules', () => {
  it('detects business-sourced pricing', () => {
    expect(isBusinessSourcedPricing('business_discount')).toBe(true);
    expect(isBusinessSourcedPricing('business_credit')).toBe(true);
    expect(isBusinessSourcedPricing('catalog')).toBe(false);
    expect(isBusinessSourcedPricing(null)).toBe(false);
  });

  it('maps quote kinds to pricingSource', () => {
    expect(pricingSourceFromBusinessQuote('credit')).toBe('business_credit');
    expect(pricingSourceFromBusinessQuote('paid', true)).toBe('business_discount');
    expect(pricingSourceFromBusinessQuote('paid', false)).toBe('catalog');
    expect(pricingSourceFromBusinessQuote(null)).toBe('catalog');
  });
});
