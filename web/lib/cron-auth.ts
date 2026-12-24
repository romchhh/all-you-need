import type { NextRequest } from 'next/server';

export function isCronAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== 'production';
  }
  const auth = request.headers.get('authorization') || request.headers.get('x-cron-secret');
  return auth === `Bearer ${secret}` || auth === secret;
}
