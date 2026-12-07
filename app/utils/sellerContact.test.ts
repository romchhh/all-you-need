import { describe, expect, it } from 'vitest';
import {
  buildSellerContactMessage,
  buildSellerTelegramLink,
} from '@/utils/sellerContact';

describe('buildSellerContactMessage', () => {
  it('formats marketplace contact message with photo and deep link', () => {
    const message = buildSellerContactMessage(
      'Электросамокат 0,35 kW, колеса 10"',
      'https://t.me/TradeGroundBot?startapp=listing_37111',
      'ru',
      {
        imageUrl:
          'https://tradegrnd.com/api/images/listings/originals/pi206523_8f2f23798c3d_0.jpg',
      }
    );

    expect(message).toBe(
      [
        'Здравствуйте!',
        'Нашел(а) ваше объявление:',
        'Электросамокат 0,35 kW, колеса 10"',
        '',
        'https://tradegrnd.com/api/images/listings/originals/pi206523_8f2f23798c3d_0.jpg',
        '',
        'Открыть в маркетплейс',
        'https://t.me/TradeGroundBot?startapp=listing_37111',
        '',
        'Предложение ещё актуально?',
      ].join('\n')
    );
  });

  it('keeps ukrainian wording', () => {
    const message = buildSellerContactMessage(
      'BMW 3 F30',
      'https://t.me/TradeGroundBot?startapp=listing_1',
      'uk'
    );
    expect(message).toContain('Вітаю!');
    expect(message).toContain('Знайшов(ла) ваше оголошення:');
    expect(message).toContain('Відкрити в маркетплейсі');
    expect(message).toContain('Пропозиція ще актуальна?');
  });
});

describe('buildSellerTelegramLink', () => {
  it('keeps the t.me link under Telegram-safe length', () => {
    const longTitle = 'A'.repeat(400);
    const message = buildSellerContactMessage(
      longTitle,
      'https://t.me/TradeGroundBot?startapp=listing_99',
      'ru',
      { imageUrl: `https://tradegrnd.com/api/images/${'x'.repeat(200)}.jpg` }
    );
    const link = buildSellerTelegramLink('seller_user', message);
    expect(link.startsWith('https://t.me/seller_user?text=')).toBe(true);
    expect(link.length).toBeLessThanOrEqual(1500);
    expect(link).toContain('text=');
  });
});
