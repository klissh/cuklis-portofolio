import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getSupabaseAdminClient } from '@/utils/supabaseAdmin';
import { requireAdminSession } from '@/utils/adminAuth';
import { isSafeSkillLogoUrl } from '@/utils/urlValidation';

function validateSkillsPayload(rawSkills: unknown): string | null {
  let parsed: unknown;
  if (typeof rawSkills === 'string') {
    try {
      parsed = JSON.parse(rawSkills);
    } catch {
      return null;
    }
  } else if (Array.isArray(rawSkills)) {
    parsed = rawSkills;
  } else if (rawSkills === undefined || rawSkills === null) {
    return '[]';
  } else {
    return null;
  }

  if (!Array.isArray(parsed)) return null;

  for (const item of parsed) {
    if (typeof item === 'string') continue;
    if (!item || typeof item !== 'object') return null;
    const record = item as { name?: unknown; logo?: unknown; category?: unknown };
    if (typeof record.name !== 'string' || !record.name.trim()) return null;
    if (typeof record.logo === 'string' && record.logo.trim() && !isSafeSkillLogoUrl(record.logo)) {
      return null;
    }
    if (
      record.category !== undefined &&
      record.category !== null &&
      typeof record.category !== 'string'
    ) {
      return null;
    }
  }

  return JSON.stringify(parsed);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await requireAdminSession())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { type, skills } = body as { type?: unknown; skills?: unknown };
    const { id } = await params;

    if (typeof type !== 'string' || !['develop', 'create'].includes(type)) {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    const normalizedSkills = validateSkillsPayload(skills);
    if (normalizedSkills === null) {
      return NextResponse.json({ error: 'Invalid skills payload or logo URL' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from('sections')
      .update({
        type,
        skills: normalizedSkills,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating section:', error);
      return NextResponse.json({ error: 'Failed to update section' }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error:', error);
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
    const { error } = await supabaseAdmin
      .from('sections')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting section:', error);
      return NextResponse.json({ error: 'Failed to delete section' }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
