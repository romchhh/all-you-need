import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { consumeAuthCode, normalizeAuthEmail } from '@/lib/auth-email-codes';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = normalizeAuthEmail(String(body.email || ''));
    const code = String(body.code || '');

    const consumed = await consumeAuthCode('email-verify', email, code);
    if (!consumed.ok) {
      return NextResponse.json({ error: consumed.error }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: 'Користувача не знайдено' }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });

    return NextResponse.json({ ok: true, email });
  } catch (error) {
    console.error('[verify-email]', error);
    return NextResponse.json({ error: 'Помилка підтвердження' }, { status: 500 });
  }
}
