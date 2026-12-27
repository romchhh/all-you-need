import { cookies } from 'next/headers';
import crypto from 'crypto';

const COOKIE = 'admin_session';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function sessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.ADMIN_PASSWORD ||
    ''
  );
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function createAdminSessionValue(): { value: string; expiresAt: Date } {
  const secret = sessionSecret();
  const expiresAt = new Date(Date.now() + MAX_AGE_MS);
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = `${expiresAt.getTime()}.${nonce}`;
  const value = secret ? `${payload}.${sign(payload, secret)}` : payload;
  return { value, expiresAt };
}

export function isValidAdminSession(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const secret = sessionSecret();
  const parts = raw.split('.');
  if (!secret) return parts.length >= 2;
  if (parts.length !== 3) return false;
  const [expiresRaw, nonce, signature] = parts;
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now() || !nonce) return false;
  const payload = `${expiresRaw}.${nonce}`;
  const expected = sign(payload, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    return isValidAdminSession(cookieStore.get(COOKIE)?.value);
  } catch {
    return false;
  }
}

export async function requireAdminAuth() {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    throw new Error('Unauthorized');
  }
}
