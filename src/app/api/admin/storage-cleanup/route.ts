import { NextRequest, NextResponse } from 'next/server';
import { cleanupUnusedFiles, cleanupOldUnusedFiles } from '@/utils/storageCleanup';
import { requireAdminSession } from '@/utils/adminAuth';

// API untuk membersihkan file yang tidak digunakan (khusus admin dashboard)
export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdminSession())) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin session required' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { mode = 'unused', daysOld = 30 } = body as { mode?: string; daysOld?: number };

    const result =
      mode === 'old'
        ? await cleanupOldUnusedFiles(daysOld)
        : await cleanupUnusedFiles();

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in admin storage cleanup API:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: (error as Error).message },
      { status: 500 }
    );
  }
}
