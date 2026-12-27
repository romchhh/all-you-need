import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/utils/adminAuth';

export async function GET() {
  try {
    const authenticated = await isAdminAuthenticated();
    if (!authenticated) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }
    return NextResponse.json({ authenticated: true });
  } catch (error) {
    console.error('Error checking admin auth:', error);
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}
