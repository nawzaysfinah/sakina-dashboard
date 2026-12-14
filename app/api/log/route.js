import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isAuthed } from '../../../lib/auth';
import { logEvent, LogError } from '../../../lib/babyLog';
import { getSupabase } from '../../../lib/supabase';

export async function POST(req) {
  if (!isAuthed(cookies().get('dash_auth')?.value)) {
    return NextResponse.json({ error: 'Please log in again' }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  try {
    return NextResponse.json(await logEvent(getSupabase(), process.env.BABY_ID, body));
  } catch (e) {
    if (e instanceof LogError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('POST /api/log failed', e);
    return NextResponse.json({ error: 'Could not save. Try again' }, { status: 500 });
  }
}
