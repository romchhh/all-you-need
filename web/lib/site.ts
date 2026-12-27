/** Public contact & socials — configure via env for production. */

export function telegramUrl(): string {
  if (process.env.NEXT_PUBLIC_BOT_URL) return process.env.NEXT_PUBLIC_BOT_URL;
  const username = (process.env.NEXT_PUBLIC_BOT_USERNAME || 'TradeGroundBot').replace(/^@/, '');
  return `https://t.me/${username}`;
}

export function instagramUrl(): string {
  return process.env.NEXT_PUBLIC_INSTAGRAM_URL || 'https://www.instagram.com/tradeground';
}

export function facebookUrl(): string {
  return process.env.NEXT_PUBLIC_FACEBOOK_URL || 'https://www.facebook.com/tradeground';
}

export function supportEmail(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@tradegrnd.com';
}

export function legalEmail(): string {
  return process.env.NEXT_PUBLIC_LEGAL_EMAIL || 'legal@tradegrnd.com';
}

function usableLegalValue(raw: string | undefined): string {
  const value = (raw || '').trim();
  if (!value) return '';
  if (/musterstra|0000000|in gründung|wird ergänzt|example\.com/i.test(value)) return '';
  return value;
}

export function companyName(): string {
  return usableLegalValue(process.env.NEXT_PUBLIC_COMPANY_NAME) || 'TradeGround';
}

export function companyAddress(): string {
  return usableLegalValue(process.env.NEXT_PUBLIC_COMPANY_ADDRESS);
}

export function companyRegister(): string {
  return usableLegalValue(process.env.NEXT_PUBLIC_COMPANY_REGISTER);
}

export function companyVat(): string {
  return usableLegalValue(process.env.NEXT_PUBLIC_COMPANY_VAT);
}

export function companyPhone(): string {
  return usableLegalValue(process.env.NEXT_PUBLIC_COMPANY_PHONE);
}

export const SOCIAL_LINKS = [
  { id: 'telegram', label: 'Telegram', href: telegramUrl },
  { id: 'instagram', label: 'Instagram', href: instagramUrl },
  { id: 'facebook', label: 'Facebook', href: facebookUrl },
] as const;
