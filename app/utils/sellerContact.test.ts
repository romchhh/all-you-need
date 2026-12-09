import { describe, expect, it } from 'vitest';
import {
  buildSellerContactMessage,
  buildSellerTelegramLink,
} from '@/utils/sellerContact';

describe('buildSellerContactMessage', () => {
  it('formats canonical contact message with short photo link', () => {
    const message = buildSellerContactMessage(
      'Электросамокат 0,35 kW, колеса 10',
      'https://t.me/TradeGroundBot/app?startapp=listing_37111',
      'ru',
      { listingId: 37111 }
    );

    expect(message).toBe(
      [
        '👋 Здравствуйте!',
        'Меня заинтересовало ваше объявление:',
        '',
        'Электросамокат 0,35 kW, колеса 10',
        '',
        'Предложение ещё актуально?',
        '',
        '📷 Фото:',
        'https://tradegrnd.com/p/37111',
        '',
        '🔗 Открыть объявление:',
        'https://t.me/TradeGroundBot/app?startapp=listing_37111',
      ].join('\n')
    );
  });

  it('keeps ukrainian wording', () => {
    const message = buildSellerContactMessage(
      'BMW 3 F30',
      'https://t.me/TradeGroundBot/app?startapp=listing_1',
      'uk',
      { listingId: 1 }
    );
    expect(message).toContain('👋 Вітаю!');
    expect(message).toContain('Мене зацікавило ваше оголошення:');
    expect(message).toContain('Пропозиція ще актуальна?');
    expect(message).toContain('📷 Фото:');
    expect(message).toContain('/p/1');
    expect(message).toContain('🔗 Відкрити оголошення:');
  });
});

describe('buildSellerTelegramLink', () => {
  it('keeps the t.me link under Telegram-safe length', () => {
    const longTitle = 'A'.repeat(400);
    const message = buildSellerContactMessage(
      longTitle,
      'https://t.me/TradeGroundBot/app?startapp=listing_99',
      'ru',
      { listingId: 99 }
    );
    const link = buildSellerTelegramLink('seller_user', message);
    expect(link.startsWith('https://t.me/seller_user?text=')).toBe(true);
    expect(link.length).toBeLessThanOrEqual(1500);
    expect(link).toContain('text=');
  });
});
