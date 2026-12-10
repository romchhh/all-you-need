import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import {
  issueAuthCode,
  normalizeAuthEmail,
  sendVerificationCodeEmail,
} from '@/lib/auth-email-codes';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = normalizeAuthEmail(String(body.email || ''));
    const password = String(body.password || '');
    const name = typeof body.name === 'string' ? body.name.trim() : '';

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Вкажіть коректний email' }, { status: 400 });
    }
    const hasUpper = /[A-ZА-ЯІЇЄҐ]/.test(password);
    const hasLower = /[a-zа-яіїєґ]/.test(password);
    const hasDigit = /\d/.test(password);
    if (password.length < 8 || !hasUpper || !hasLower || !hasDigit) {
      return NextResponse.json(
        {
          error:
            'Пароль має містити мінімум 8 символів, велику й малу літеру та цифру',
        },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, emailVerifiedAt: true },
    });

    if (existing?.passwordHash && existing.emailVerifiedAt) {
      return NextResponse.json(
        { error: 'Користувач з таким email вже існує. Увійдіть або скиньте пароль.' },
        { status: 400 },
      );
    }

    const hashed = await bcrypt.hash(password, 10);
    const firstName = name.split(/\s+/)[0] || null;
    const lastName = name.split(/\s+/).slice(1).join(' ') || null;

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          passwordHash: hashed,
          emailVerifiedAt: null,
          ...(name ? { name, firstName, lastName } : {}),
        },
      });
    } else {
      const user = await prisma.user.create({
        data: {
          telegramId: null,
          email,
          passwordHash: hashed,
          emailVerifiedAt: null,
          name: name || null,
          firstName,
          lastName,
          agreementAccepted: false,
        },
      });
      await prisma.authIdentity.create({
        data: {
          userId: user.id,
          provider: 'credentials',
          providerUserId: email,
          email,
        },
      });
    }

    if (existing) {
      await prisma.authIdentity.upsert({
        where: {
          provider_providerUserId: { provider: 'credentials', providerUserId: email },
        },
        create: {
          userId: existing.id,
          provider: 'credentials',
          providerUserId: email,
          email,
        },
        update: { email },
      });
    }

    const { code } = await issueAuthCode('email-verify', email);
    const sent = await sendVerificationCodeEmail(email, code);
    const isDev = process.env.NODE_ENV !== 'production';

    if (!sent.success) {
      console.warn('[register] email send failed, code=', code, sent.error);
      if (isDev) {
        return NextResponse.json({
          needsVerification: true,
          email,
          message: 'Код надіслано (dev: email не пішов — використайте код нижче)',
          devCode: code,
        });
      }
      return NextResponse.json(
        { error: sent.error || 'Не вдалося надіслати код. Перевірте RESEND_API_KEY.' },
        { status: 502 },
      );
    }

    return NextResponse.json({
      needsVerification: true,
      email,
      message: 'Ми надіслали код підтвердження на вашу пошту',
      ...(isDev ? { devCode: code } : {}),
    });
  } catch (error) {
    console.error('[register]', error);
    const message = error instanceof Error ? error.message : '';
    if (message.includes('does not exist') || message.includes('P1003')) {
      return NextResponse.json(
        { error: 'База даних недоступна. Перезапустіть postgres і web-сервер.' },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: isDevError(error) ? `Помилка реєстрації: ${message}` : 'Помилка реєстрації' },
      { status: 500 },
    );
  }
}

function isDevError(error: unknown): boolean {
  return process.env.NODE_ENV !== 'production' && error instanceof Error;
}
