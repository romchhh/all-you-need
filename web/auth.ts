import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { authConfig } from '@/auth.config';
import { prisma } from '@/lib/prisma';
import { normalizeAuthEmail } from '@/lib/auth-email-codes';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    ...authConfig.providers,
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = normalizeAuthEmail(String(credentials?.email || ''));
        const password = String(credentials?.password || '');
        if (!email || !password) {
          throw new Error('Введіть email та пароль');
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.passwordHash) {
          throw new Error('Невірний email або пароль');
        }

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) throw new Error('Невірний email або пароль');

        if (!user.emailVerifiedAt) {
          throw new Error('EMAIL_NOT_VERIFIED');
        }

        if (!user.isActive) {
          throw new Error('ACCOUNT_DISABLED');
        }

        return {
          id: String(user.id),
          email: user.email,
          name: user.name || user.firstName || user.email,
          image: user.avatar,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (account?.provider === 'credentials') return true;

      if (account?.provider !== 'google' || !account.providerAccountId) {
        return false;
      }

      const googleSub = account.providerAccountId;
      const email = (user.email || profile?.email || '').trim().toLowerCase() || null;
      const name =
        (user.name || (profile as { name?: string } | undefined)?.name || '').trim() || null;
      const avatar = user.image || null;

      const existingIdentity = await prisma.authIdentity.findUnique({
        where: {
          provider_providerUserId: {
            provider: 'google',
            providerUserId: googleSub,
          },
        },
      });

      if (existingIdentity) {
        const existingUser = await prisma.user.findUnique({
          where: { id: existingIdentity.userId },
          select: { avatar: true, isActive: true },
        });
        if (!existingUser?.isActive) return false;
        // Don't clobber a custom /avatars upload with Google picture on every login
        const keepCustomAvatar =
          !!existingUser?.avatar &&
          (existingUser.avatar.startsWith('/avatars/') ||
            existingUser.avatar.includes('/avatars/'));
        await prisma.user.update({
          where: { id: existingIdentity.userId },
          data: {
            ...(email ? { email } : {}),
            ...(name ? { name, firstName: name.split(/\s+/)[0] || name } : {}),
            ...(avatar && !keepCustomAvatar ? { avatar } : {}),
            emailVerifiedAt: new Date(),
          },
        });
        return true;
      }

      let dbUser = email != null ? await prisma.user.findUnique({ where: { email } }) : null;
      if (dbUser && !dbUser.isActive) return false;

      if (!dbUser) {
        const firstName = name?.split(/\s+/)[0] || null;
        const lastName = name?.split(/\s+/).slice(1).join(' ') || null;
        dbUser = await prisma.user.create({
          data: {
            telegramId: null,
            email,
            emailVerifiedAt: email ? new Date() : null,
            name,
            firstName,
            lastName,
            avatar,
            agreementAccepted: true,
          },
        });
      } else if (!dbUser.emailVerifiedAt) {
        const keepCustomAvatar =
          !!dbUser.avatar &&
          (dbUser.avatar.startsWith('/avatars/') || dbUser.avatar.includes('/avatars/'));
        await prisma.user.update({
          where: { id: dbUser.id },
          data: {
            emailVerifiedAt: new Date(),
            ...(name ? { name } : {}),
            ...(avatar && !keepCustomAvatar ? { avatar } : {}),
          },
        });
      }

      await prisma.authIdentity.create({
        data: {
          userId: dbUser.id,
          provider: 'google',
          providerUserId: googleSub,
          email,
          rawProfile: JSON.stringify({ sub: googleSub, email, name, picture: avatar }),
        },
      });

      return true;
    },
    async jwt({ token, user, account }) {
      if (user?.id) {
        const n = Number(user.id);
        if (!Number.isNaN(n)) token.userId = n;
      }

      if (account?.provider === 'google' && account.providerAccountId) {
        const identity = await prisma.authIdentity.findUnique({
          where: {
            provider_providerUserId: {
              provider: 'google',
              providerUserId: account.providerAccountId,
            },
          },
          select: { userId: true },
        });
        if (identity) token.userId = identity.userId;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === 'number') {
        (session.user as { id?: number }).id = token.userId;
      }
      return session;
    },
  },
});
