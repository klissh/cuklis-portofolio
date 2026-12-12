import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSupabaseAdminClient } from '@/utils/supabaseAdmin';
import { deleteStorageFileByUrl } from '@/utils/storageCleanup';
import { requireAdminSession } from '@/utils/adminAuth';
import { isSafeHttpUrl } from '@/utils/urlValidation';
import { normalizeTechStack } from '@/types/portfolio';

function optionalTrimmed(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}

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
    const image = typeof body.image === 'string' ? body.image.trim() : '';
    const link = typeof body.link === 'string' ? body.link.trim() : '';
    const category = optionalTrimmed(body.category);
    const repoUrl = typeof body.repo_url === 'string' ? body.repo_url.trim() : '';
    const role = optionalTrimmed(body.role);
    const impact = optionalTrimmed(body.impact);
    const techStack = normalizeTechStack(body.tech_stack, 12);
    const isPrivate = Boolean(body.is_private);

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    if (image && !isSafeHttpUrl(image)) {
      return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
    }
    if (link && !isSafeHttpUrl(link)) {
      return NextResponse.json({ error: 'Invalid project link URL' }, { status: 400 });
    }
    if (repoUrl && !isSafeHttpUrl(repoUrl)) {
      return NextResponse.json({ error: 'Invalid repository URL' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from('projects')
      .update({
        title,
        description,
        image,
        link,
        category,
        tech_stack: techStack.length > 0 ? techStack : null,
        repo_url: repoUrl || null,
        role,
        impact,
        is_private: isPrivate,
      })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating project:', error);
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
      .from('projects')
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
        console.error('Error deleting project storage file:', cleanupError);
      }
    }

    revalidatePath('/');
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Error deleting project:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
