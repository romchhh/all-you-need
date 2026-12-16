import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { consumeAuthCode, normalizeAuthEmail } from '@/lib/auth-email-codes';
import { isPasswordAcceptable } from '@/lib/password-strength';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = normalizeAuthEmail(String(body.email || ''));
    const code = String(body.code || '').trim();
    const password = String(body.password || '');

    if (!email || !code || !password) {
      return NextResponse.json({ error: 'Заповніть усі поля' }, { status: 400 });
    }
    if (!isPasswordAcceptable(password)) {
      return NextResponse.json(
        { error: 'Пароль має містити мінімум 8 символів, велику й малу літеру та цифру' },
        { status: 400 },
      );
    }

    const consumed = await consumeAuthCode('password-reset', email, code);
    if (!consumed.ok) {
      return NextResponse.json({ error: consumed.error }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'Користувача не знайдено' }, { status: 404 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, updatedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/auth/reset-password]', error);
    return NextResponse.json({ error: 'Reset failed' }, { status: 500 });
  }
}
