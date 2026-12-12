import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSupabaseAdminClient } from '@/utils/supabaseAdmin';
import { deleteStorageFileByUrl } from '@/utils/storageCleanup';
import { requireAdminSession } from '@/utils/adminAuth';
import { isSafeHttpUrl } from '@/utils/urlValidation';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await requireAdminSession())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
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
    const logo = typeof body.logo === 'string' ? body.logo.trim() : undefined;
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
    if (logo && !isSafeHttpUrl(logo)) {
      return NextResponse.json({ error: 'Invalid experience logo URL' }, { status: 400 });
    }

    const updatePayload: Record<string, unknown> = {
      title,
      description,
      date_start,
      date_end,
      company,
      link,
      image,
      order,
    };
    if (logo !== undefined) {
      updatePayload.logo = logo;
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from('experiences')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating experience:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await requireAdminSession())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const supabaseAdmin = getSupabaseAdminClient();
    const { data: deletedRecord, error } = await supabaseAdmin
      .from('experiences')
      .delete()
      .eq('id', id)
      .select('image')
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (deletedRecord?.image) {
      try {
        await deleteStorageFileByUrl(deletedRecord.image);
      } catch (cleanupError) {
        console.error('Error deleting experience storage file:', cleanupError);
      }
    }

    revalidatePath('/');
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Error deleting experience:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
