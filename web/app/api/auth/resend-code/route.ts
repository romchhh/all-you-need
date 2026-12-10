import { NextRequest, NextResponse } from 'next/server';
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
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerifiedAt: true, passwordHash: true },
    });
    if (!user?.passwordHash) {
      return NextResponse.json({ error: 'Користувача не знайдено' }, { status: 404 });
    }
    if (user.emailVerifiedAt) {
      return NextResponse.json({ error: 'Email уже підтверджено' }, { status: 400 });
    }

    const { code } = await issueAuthCode('email-verify', email);
    const sent = await sendVerificationCodeEmail(email, code);
    const isDev = process.env.NODE_ENV !== 'production';
    if (!sent.success) {
      console.warn('[resend-code] failed, code=', code, sent.error);
      if (isDev) {
        return NextResponse.json({ ok: true, email, devCode: code });
      }
      return NextResponse.json({ error: sent.error || 'Не вдалося надіслати код' }, { status: 502 });
    }
    return NextResponse.json({ ok: true, email, ...(isDev ? { devCode: code } : {}) });
  } catch (error) {
    console.error('[resend-code]', error);
    return NextResponse.json({ error: 'Помилка' }, { status: 500 });
  }
}
