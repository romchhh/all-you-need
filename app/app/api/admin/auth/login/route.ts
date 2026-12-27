import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  ADMIN_CREDENTIALS_ENV_HINT,
  resolveAdminCredentials,
} from '@/lib/adminCredentials';
import { createAdminSessionValue } from '@/utils/adminAuth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body;

    const adminCreds = resolveAdminCredentials();

    if (!adminCreds) {
      return NextResponse.json(
        {
          error: 'Admin credentials not configured',
          hint: ADMIN_CREDENTIALS_ENV_HINT,
        },
        { status: 500 }
      );
    }

    if (username !== adminCreds.username || password !== adminCreds.password) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    const session = createAdminSessionValue();

    const cookieStore = await cookies();
    cookieStore.set('admin_session', session.value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: session.expiresAt,
      path: '/',
    });

    return NextResponse.json({
      success: true,
      expiresAt: session.expiresAt.toISOString(),
    });
  } catch (error) {
    console.error('Error in admin login:', error);
    return NextResponse.json(
      { error: 'Failed to login' },
      { status: 500 }
    );
  }
}
