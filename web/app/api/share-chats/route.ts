import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSessionUserId } from '@/lib/session-user';
import { getRequestLang } from '@/lib/request-lang';
import { apiError } from '@/lib/api-errors';
import { ensureShareChatTables } from '@/lib/ensure-runtime-tables';

export async function GET() {
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await ensureShareChatTables();
    const [catalog, mine] = await Promise.all([
      prisma.shareChatCatalog.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        take: 80,
        select: {
          id: true,
          title: true,
          subtitle: true,
          inviteLink: true,
          cityKey: true,
          memberCount: true,
        },
      }),
      prisma.userShareChat.findMany({
        where: { userId, isSaved: true },
        orderBy: { id: 'desc' },
        take: 80,
        select: {
          id: true,
          title: true,
          subtitle: true,
          inviteLink: true,
          catalogChatId: true,
        },
      }),
    ]);
    return NextResponse.json({ catalog, mine });
  } catch (error) {
    console.error('[GET /api/share-chats]', error);
    return NextResponse.json({ catalog: [], mine: [] });
  }
}

export async function POST(request: NextRequest) {
  const lang = await getRequestLang();
  try {
    const userId = await requireSessionUserId();
    if (userId == null) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await ensureShareChatTables();
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    const inviteLink = String(body.inviteLink || '').trim();
    if (!title || !inviteLink) {
      return NextResponse.json(
        { error: apiError(lang, 'Вкажіть назву і посилання на чат', 'Укажите название и ссылку на чат') },
        { status: 400 },
      );
    }
    const row = await prisma.userShareChat.create({
      data: {
        userId,
        title,
        inviteLink,
        subtitle: body.subtitle ? String(body.subtitle) : null,
        source: 'custom',
        isSaved: true,
      },
    });
    return NextResponse.json({ ok: true, id: row.id });
  } catch (error) {
    console.error('[POST /api/share-chats]', error);
    return NextResponse.json(
      { error: apiError(lang, 'Не вдалося зберегти чат', 'Не удалось сохранить чат') },
      { status: 500 },
    );
  }
}
