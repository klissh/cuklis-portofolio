import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSupabasePublicClient } from '@/utils/supabaseClient';
import { getSupabaseAdminClient } from '@/utils/supabaseAdmin';
import { requireAdminSession } from '@/utils/adminAuth';
import { isSafeHttpUrl } from '@/utils/urlValidation';

export async function GET() {
  try {
    const supabasePublic = getSupabasePublicClient();
    const { data, error } = await supabasePublic
      .from('experiences')
      .select('*')
      .order('order', { ascending: true })
      .order('id', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching experiences:', error);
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
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const date_start = typeof body.date_start === 'string' ? body.date_start.trim() : '';
    const date_end = typeof body.date_end === 'string' ? body.date_end.trim() : '';
    const company = typeof body.company === 'string' ? body.company.trim() : '';
    const link = typeof body.link === 'string' ? body.link.trim() : '';
    const image = typeof body.image === 'string' ? body.image.trim() : '';
    const order =
      typeof body.order === 'number' && Number.isFinite(body.order) ? body.order : 0;

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    if (link && !isSafeHttpUrl(link)) {
      return NextResponse.json({ error: 'Invalid experience link URL' }, { status: 400 });
    }
    if (image && !isSafeHttpUrl(image)) {
      return NextResponse.json({ error: 'Invalid experience image URL' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from('experiences')
      .insert([{ title, description, date_start, date_end, company, link, image, order }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('Error creating experience:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
