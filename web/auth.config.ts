import type { NextAuthConfig } from 'next-auth';
import { customFetch } from 'next-auth';
import Google from 'next-auth/providers/google';
import { resolveGoogleRedirectUri } from '@/lib/google-oauth';
import {
  langFromPathname,
  stripLocalePrefix,
  withLang,
} from '@/lib/locale-path';

const googleId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
const googleSecret = process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET;
const googleRedirectUri = resolveGoogleRedirectUri();

function matchesPathPrefix(barePath: string, prefix: string): boolean {
  return barePath === prefix || barePath.startsWith(`${prefix}/`);
}

function isProtectedPath(barePath: string): boolean {
  return (
    matchesPathPrefix(barePath, '/sell') ||
    matchesPathPrefix(barePath, '/profile') ||
    matchesPathPrefix(barePath, '/subscriptions') ||
    matchesPathPrefix(barePath, '/cabinet') ||
    matchesPathPrefix(barePath, '/business/new') ||
    matchesPathPrefix(barePath, '/business/edit') ||
    matchesPathPrefix(barePath, '/referral')
  );
}

/** Edge-safe Auth.js config (no Prisma / bcrypt). */
export const authConfig = {
  providers: [
    Google({
      clientId: googleId || 'missing-google-client-id',
      clientSecret: googleSecret || 'missing-google-client-secret',
      allowDangerousEmailAccountLinking: true,
      // Google Console registers /api/v1/auth/google/callback (not Auth.js default).
      authorization: {
        params: {
          redirect_uri: googleRedirectUri,
        },
      },
      // Token exchange also requires the same redirect_uri as authorize.
      [customFetch]: async (...args: Parameters<typeof fetch>) => {
        const init = args[1];
        const body = init?.body;
        if (
          body &&
          typeof body === 'object' &&
          'set' in body &&
          typeof (body as URLSearchParams).set === 'function' &&
          typeof (body as URLSearchParams).get === 'function' &&
          (body as URLSearchParams).get('redirect_uri')
        ) {
          (body as URLSearchParams).set('redirect_uri', googleRedirectUri);
        }
        return fetch(...args);
      },
    }),
  ],
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  },
  callbacks: {
    authorized({ auth, request }) {
      const pathname = request.nextUrl.pathname;
      const bare = stripLocalePrefix(pathname);
      if (!isProtectedPath(bare)) return true;
      if (auth) return true;

      const lang = langFromPathname(pathname) || 'ru';
      const loginPath = withLang('/login', lang);
      const url = new URL(loginPath, request.nextUrl.origin);
      url.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`);
      return Response.redirect(url);
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === 'number') {
        (session.user as { id?: number }).id = token.userId;
      }
      return session;
    },
  },
  trustHost: true,
} satisfies NextAuthConfig;
