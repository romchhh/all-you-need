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

export function companyName(): string {
  return process.env.NEXT_PUBLIC_COMPANY_NAME || 'TradeGround GmbH (in Gründung)';
}

export function companyAddress(): string {
  return (
    process.env.NEXT_PUBLIC_COMPANY_ADDRESS ||
    'Musterstraße 1, 10115 Berlin, Deutschland'
  );
}

export function companyRegister(): string {
  return process.env.NEXT_PUBLIC_COMPANY_REGISTER || 'HRB — (wird ergänzt)';
}

export function companyVat(): string {
  return process.env.NEXT_PUBLIC_COMPANY_VAT || 'USt-IdNr. — (wird ergänzt)';
}

export function companyPhone(): string {
  return process.env.NEXT_PUBLIC_COMPANY_PHONE || '+49 30 0000000';
}

export const SOCIAL_LINKS = [
  { id: 'telegram', label: 'Telegram', href: telegramUrl },
  { id: 'instagram', label: 'Instagram', href: instagramUrl },
  { id: 'facebook', label: 'Facebook', href: facebookUrl },
] as const;
