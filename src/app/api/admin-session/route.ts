import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/utils/adminAuth';

export async function GET() {
  if (await requireAdminSession()) {
    return NextResponse.json({ authenticated: true });
  }
  return new NextResponse('Unauthorized', { status: 401 });
}
