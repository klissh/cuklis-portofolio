import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSupabasePublicClient } from '@/utils/supabaseClient';
import { getSupabaseAdminClient } from '@/utils/supabaseAdmin';
import { requireAdminSession } from '@/utils/adminAuth';
import { isSafeHttpUrl } from '@/utils/urlValidation';

function optionalTrimmed(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}

export async function GET() {
  try {
    const supabasePublic = getSupabasePublicClient();
    const { data, error } = await supabasePublic
      .from('certificates')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching certificates:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdminSession())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const image = typeof body.image === 'string' ? body.image.trim() : '';
    const link = typeof body.link === 'string' ? body.link.trim() : '';
    const issuer = optionalTrimmed(body.issuer);
    const issuedYear = optionalTrimmed(body.issued_year);
    const credentialId = optionalTrimmed(body.credential_id);

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    if (image && !isSafeHttpUrl(image)) {
      return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
    }
    if (link && !isSafeHttpUrl(link)) {
      return NextResponse.json({ error: 'Invalid certificate link URL' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from('certificates')
      .insert([{
        title,
        image,
        link,
        issuer,
        issued_year: issuedYear,
        credential_id: credentialId,
      }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('Error creating certificate:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
