/** Client-safe phone helpers (no Node fs). */

export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone?.trim()) return null;
  let cleaned = phone.trim().replace(/[^\d+]/g, '');
  if (cleaned.startsWith('00')) cleaned = `+${cleaned.slice(2)}`;
  if (cleaned.startsWith('+380')) return cleaned;
  if (cleaned.startsWith('380')) return `+${cleaned}`;
  if (cleaned.startsWith('+49')) return cleaned;
  if (cleaned.startsWith('49') && cleaned.length >= 11) return `+${cleaned}`;
  // Ukrainian local: 0XXXXXXXXX (10 digits)
  if (cleaned.startsWith('0') && cleaned.length === 10) return `+380${cleaned.slice(1)}`;
  if (/^[0-9]{9}$/.test(cleaned)) return `+380${cleaned}`;
  // German local: 0 + 10–12 digits
  if (cleaned.startsWith('0') && cleaned.length >= 11 && cleaned.length <= 13) {
    return `+49${cleaned.slice(1)}`;
  }
  if (cleaned.startsWith('+') && /^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  throw new Error('INVALID_PHONE');
}

export function validatePhoneInput(phone: string): boolean {
  if (!phone.trim()) return true;
  try {
    normalizePhone(phone);
    return true;
  } catch {
    return false;
  }
}
