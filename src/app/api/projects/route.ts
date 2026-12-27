import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSupabasePublicClient } from '@/utils/supabaseClient';
import { getSupabaseAdminClient } from '@/utils/supabaseAdmin';
import { requireAdminSession } from '@/utils/adminAuth';
import { isSafeHttpUrl } from '@/utils/urlValidation';
import { normalizeTechStack } from '@/types/portfolio';

function optionalTrimmed(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}

export async function GET() {
  try {
    const supabasePublic = getSupabasePublicClient();
    const { data, error } = await supabasePublic
      .from('projects')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const normalized = Array.isArray(data)
      ? data.map((row) => ({
          ...row,
          tech_stack: normalizeTechStack((row as { tech_stack?: unknown }).tech_stack),
        }))
      : [];

    return NextResponse.json(normalized);
  } catch (error) {
    console.error('Error fetching projects:', error);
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
      .insert([{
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
      }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('Error creating project:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
