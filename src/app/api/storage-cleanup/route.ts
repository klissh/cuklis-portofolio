import { NextRequest, NextResponse } from 'next/server';
import { cleanupUnusedFiles, cleanupOldUnusedFiles } from '@/utils/storageCleanup';
import { timingSafeStringEqual } from '@/utils/adminAuth';

function validateApiKey(request: NextRequest): boolean {
  const apiKey = request.headers.get('x-api-key');
  const validApiKey = process.env.STORAGE_CLEANUP_API_KEY;

  if (!validApiKey) {
    console.error('STORAGE_CLEANUP_API_KEY is not set in environment variables');
    return false;
  }

  if (!apiKey) return false;
  return timingSafeStringEqual(apiKey, validApiKey);
}

// API untuk membersihkan file yang tidak digunakan (POST saja; operasi destruktif dilarang di GET)
export async function POST(request: NextRequest) {
  try {
    if (!validateApiKey(request)) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid API key' },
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
    console.error('Error in storage cleanup API:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: (error as Error).message },
      { status: 500 }
    );
  }
}
