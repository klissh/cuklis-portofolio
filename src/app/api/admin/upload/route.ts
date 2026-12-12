import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/utils/adminAuth';
import { getSupabaseAdminClient } from '@/utils/supabaseAdmin';
import { ALLOWED_STORAGE_BUCKETS, type StorageBucket } from '@/utils/storageCleanup';

const ALLOWED_BUCKET_SET = new Set<string>(ALLOWED_STORAGE_BUCKETS);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_CV_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdminSession())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const bucketRaw = formData.get('bucket');

    if (typeof bucketRaw !== 'string' || !ALLOWED_BUCKET_SET.has(bucketRaw)) {
      return NextResponse.json({ error: 'Invalid storage bucket.' }, { status: 400 });
    }
    const bucket = bucketRaw as StorageBucket;

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: 'File is required and cannot be empty.' }, { status: 400 });
    }

    let ext: string | undefined;
    if (bucket === 'cv-files') {
      if (file.type !== 'application/pdf') {
        return NextResponse.json(
          { error: 'CV files must be application/pdf.' },
          { status: 400 }
        );
      }
      if (file.size > MAX_CV_SIZE_BYTES) {
        return NextResponse.json(
          { error: 'CV file size exceeds the 10 MB limit.' },
          { status: 413 }
        );
      }
      ext = 'pdf';
    } else {
      ext = IMAGE_MIME_TO_EXT[file.type];
      if (!ext) {
        return NextResponse.json(
          { error: 'Unsupported image MIME type. Allowed: JPEG, PNG, WebP, AVIF.' },
          { status: 400 }
        );
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        return NextResponse.json(
          { error: 'Image file size exceeds the 5 MB limit.' },
          { status: 413 }
        );
      }
    }

    const fileName = `${crypto.randomUUID()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const supabaseAdmin = getSupabaseAdminClient();

    const { error: uploadError } = await supabaseAdmin.storage
      .from(bucket)
      .upload(fileName, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Server upload error:', uploadError);
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from(bucket)
      .getPublicUrl(fileName);

    return NextResponse.json({ url: publicUrlData.publicUrl });
  } catch (error) {
    console.error('Upload API error:', error);
    return NextResponse.json(
      { error: (error as Error).message || 'Internal server error' },
      { status: 500 }
    );
  }
}
