import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { isPasswordAcceptable } from '@/lib/password-strength';

export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const currentPassword = String(body.currentPassword || '');
    const nextPassword = String(body.nextPassword || '');
    if (!isPasswordAcceptable(nextPassword)) {
      return NextResponse.json(
        { error: 'Пароль має містити мінімум 8 символів, велику й малу літеру та цифру' },
        { status: 400 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (user.passwordHash) {
      const ok = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!ok) return NextResponse.json({ error: 'Невірний поточний пароль' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(nextPassword, 12);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[POST /api/user/password]', error);
    return NextResponse.json({ error: 'Не вдалося змінити пароль' }, { status: 500 });
  }
}
