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
      .from('profile')
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('Error fetching profile:', error);
      return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    if (!(await requireAdminSession())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const bio = typeof body.bio === 'string' ? body.bio : '';
    const description = typeof body.description === 'string' ? body.description : '';
    const titles = typeof body.titles === 'string' ? body.titles : '[]';
    const cv_url = typeof body.cv_url === 'string' ? body.cv_url.trim() : '';
    const photo_url = typeof body.photo_url === 'string' ? body.photo_url.trim() : '';

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }
    if (cv_url && !isSafeHttpUrl(cv_url)) {
      return NextResponse.json({ error: 'Invalid CV URL' }, { status: 400 });
    }
    if (photo_url && !isSafeHttpUrl(photo_url)) {
      return NextResponse.json({ error: 'Invalid photo URL' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdminClient();

    const { data: existingProfile, error: lookupError } = await supabaseAdmin
      .from('profile')
      .select('id')
      .maybeSingle();

    if (lookupError) {
      console.error('Error looking up profile:', lookupError);
      return NextResponse.json({ error: 'Failed to lookup profile' }, { status: 500 });
    }

    let result;
    if (existingProfile) {
      const { data, error } = await supabaseAdmin
        .from('profile')
        .update({
          name,
          bio,
          description,
          titles,
          cv_url,
          photo_url,
        })
        .eq('id', existingProfile.id)
        .select()
        .single();

      if (error) {
        console.error('Error updating profile:', error);
        return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
      }
      result = data;
    } else {
      const { data, error } = await supabaseAdmin
        .from('profile')
        .insert([{
          name,
          bio,
          description,
          titles,
          cv_url,
          photo_url,
        }])
        .select()
        .single();

      if (error) {
        console.error('Error creating profile:', error);
        return NextResponse.json({ error: 'Failed to create profile' }, { status: 500 });
      }
      result = data;
    }

    revalidatePath('/');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
