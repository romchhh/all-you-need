import type { NextRequest } from 'next/server';
import { handlers } from '@/auth';

/**
 * Google Console redirect URI is /api/v1/auth/google/callback.
 * Auth.js only understands /api/auth/callback/google — next.config rewrites
 * keep the original pathname on the Request, which causes UnknownAction.
 * Forward with a rewritten URL so Auth.js can parse the action.
 */
function toAuthJsCallback(req: NextRequest): NextRequest {
  const url = new URL(req.url);
  url.pathname = '/api/auth/callback/google';
  return new NextRequest(url, req);
}

export function GET(req: NextRequest) {
  return handlers.GET(toAuthJsCallback(req));
}

export function POST(req: NextRequest) {
  return handlers.POST(toAuthJsCallback(req));
}
