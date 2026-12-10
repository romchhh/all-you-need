import type { NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';

const googleId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
const googleSecret = process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET;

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
      const path = request.nextUrl.pathname;
      const isProtected =
        path.startsWith('/sell') ||
        path.startsWith('/favorites') ||
        path.startsWith('/profile') ||
        path.startsWith('/cabinet') ||
        path.startsWith('/business/new') ||
        path.startsWith('/business/edit');
      if (isProtected) return !!auth;
      return true;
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
