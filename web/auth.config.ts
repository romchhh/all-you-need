import type { NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import {
  langFromPathname,
  stripLocalePrefix,
  withLang,
} from '@/lib/locale-path';

const googleId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
const googleSecret = process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET;

function isProtectedPath(barePath: string): boolean {
  return (
    barePath.startsWith('/sell') ||
    barePath.startsWith('/favorites') ||
    barePath.startsWith('/profile') ||
    barePath.startsWith('/cabinet') ||
    barePath.startsWith('/business/new') ||
    barePath.startsWith('/business/edit')
  );
}

/** Edge-safe Auth.js config (no Prisma / bcrypt). */
export const authConfig = {
  providers: [
    Google({
      clientId: googleId || 'missing-google-client-id',
      clientSecret: googleSecret || 'missing-google-client-secret',
      allowDangerousEmailAccountLinking: true,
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
