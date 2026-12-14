import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isAuthed } from '../../../lib/auth';
import { getHome } from '../../../lib/babyLog';
import { getSupabase } from '../../../lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAuthed(cookies().get('dash_auth')?.value)) {
    return NextResponse.json({ error: 'Please log in again' }, { status: 401 });
  }
  try {
    return NextResponse.json(await getHome(getSupabase(), process.env.BABY_ID));
  } catch (e) {
    console.error('GET /api/today failed', e);
    return NextResponse.json({ error: 'Could not load the log' }, { status: 500 });
  }
}
