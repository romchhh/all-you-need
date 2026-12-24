import { NextRequest, NextResponse } from 'next/server';
import { isCronAuthorized } from '@/lib/cron-auth';
import { processDueWebBusinessReviewInvites } from '@/lib/review-invite';

export async function POST(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await processDueWebBusinessReviewInvites(50);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('[cron/review-invites]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
