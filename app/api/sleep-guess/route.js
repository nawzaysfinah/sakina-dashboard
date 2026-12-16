import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isAuthed } from '../../../lib/auth';
import { dismissSleepGuess, LogError } from '../../../lib/babyLog';
import { getSupabase } from '../../../lib/supabase';

// "Not asleep" on a sleep guess. Remembered so the bot's evening review skips it too.
export async function POST(req) {
  if (!isAuthed(cookies().get('dash_auth')?.value)) {
    return NextResponse.json({ error: 'Please log in again' }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  try {
    await dismissSleepGuess(getSupabase(), process.env.BABY_ID, body?.key);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof LogError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('POST /api/sleep-guess failed', e);
    return NextResponse.json({ error: 'Could not save. Try again' }, { status: 500 });
  }
}
