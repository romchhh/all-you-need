import { describe, expect, it } from 'vitest';
import {
  buildSellerContactMessage,
  buildSellerTelegramLink,
} from '@/utils/sellerContact';

describe('buildSellerContactMessage', () => {
  it('keeps a compact message without stuffing image urls into text', () => {
    const message = buildSellerContactMessage(
      'BMW 3 F30',
      'https://t.me/TradeGroundBot?startapp=listing_1',
      'ru',
      { imageUrl: `https://cdn.example.com/${'x'.repeat(800)}.jpg` }
    );
    expect(message).toContain('BMW 3 F30');
    expect(message).toContain('startapp=listing_1');
    expect(message).not.toContain('cdn.example.com');
    expect(message).toContain('Предложение ещё актуально?');
  });
});

describe('buildSellerTelegramLink', () => {
  it('keeps the t.me link under Telegram-safe length', () => {
    const longTitle = 'A'.repeat(400);
    const message = buildSellerContactMessage(
      longTitle,
      'https://t.me/TradeGroundBot?startapp=listing_99',
      'ru'
    );
    const link = buildSellerTelegramLink('seller_user', message);
    expect(link.startsWith('https://t.me/seller_user?text=')).toBe(true);
    expect(link.length).toBeLessThanOrEqual(1500);
    expect(link).toContain('text=');
  });
});
