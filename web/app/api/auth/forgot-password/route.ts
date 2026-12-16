import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  issueAuthCode,
  normalizeAuthEmail,
  sendPasswordResetCodeEmail,
} from '@/lib/auth-email-codes';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = normalizeAuthEmail(String(body.email || ''));
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Вкажіть коректний email' }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true, passwordHash: true },
    });

    // Always return ok to avoid email enumeration
    if (!user?.passwordHash) {
      return NextResponse.json({ ok: true });
    }

    const { code } = await issueAuthCode('password-reset', email);
    await sendPasswordResetCodeEmail(email, code);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/auth/forgot-password]', error);
    return NextResponse.json({ error: 'Failed to send code' }, { status: 500 });
  }
}
