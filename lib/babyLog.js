// Reads and writes must match sakina-bot/src/babyLog/tap.js: same detail shapes,
// same 30-minute bottle merge, same auto-closing of an open sleep.
import { fetchFeedWindow } from './feedWindow';
import { buildDays } from './reports';
import { guessSleeps, guessReason } from './sleepGuess';
import { clock } from './time';
import { MAX_SESSION_MIN, goalFor, tummyToday } from './tummyTime';
import { guideFor, wakeNow } from './wakeWindow';

const MINUTE = 60 * 1000;
const DAY    = 24 * 60 * MINUTE;
const UNIQUE_VIOLATION = '23505';

export class LogError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

async function must(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

const iso = (ms) => new Date(ms).toISOString();

// ── Read ──────────────────────────────────────────────────────────────────────

export async function getHome(supabase, babyId, now = Date.now()) {
  const [events, caregivers, dismissed] = await Promise.all([
    // Two weeks so sleep guesses can learn this baby's rhythm, same as the bot.
    must(supabase.from('baby_events_effective')
      .select('id, kind, start_at, end_at, detail, source, logged_by')
      .eq('baby_id', babyId)
      .in('kind', ['sleep', 'feed', 'diaper', 'pump', 'tummy'])
      .gte('start_at', iso(now - 14 * DAY))
      .order('start_at', { ascending: false })),
    must(supabase.from('users')
      .select('id, name, baby_name, baby_dob, plan, plan_expires_at')
      .or(`id.eq.${babyId},linked_user_id.eq.${babyId}`)),
    // Missing table (setup SQL not run yet) just means nothing dismissed.
    supabase.from('sleep_guess_dismissed').select('guess_key').eq('baby_id', babyId)
      .then(({ data }) => new Set((data || []).map(r => r.guess_key))),
  ]);

  const owner = caregivers.find(u => String(u.id) === String(babyId));
  const pro   = isProUser(owner, now);

  const latch  = (e) => e.kind === 'feed' && e.detail?.type === 'latch';
  const bottle = (e) => e.kind === 'feed' && e.detail?.type !== 'latch';

  const lastFeed = events.find(e => e.kind === 'feed') || null;
  let nextFeedAt = null;
  if (pro && lastFeed) {
    const w = await fetchFeedWindow(babyId, lastFeed.detail, new Date(lastFeed.start_at), supabase, owner?.baby_dob);
    nextFeedAt = w.predictedMs;
  }

  return {
    now,
    pro,
    babyName:   owner?.baby_name || 'Baby',
    caregivers: caregivers.map(u => ({ id: String(u.id), name: (u.name || 'Caregiver').split(' ')[0] })),
    nextFeedAt,
    openSleep:  events.find(e => e.kind === 'sleep' && e.source === 'tap' && !e.end_at) || null,
    last: {
      sleep:  events.find(e => e.kind === 'sleep' && e.end_at) || null,
      latch:  events.find(latch) || null,
      bottle: events.find(bottle) || null,
      diaper: events.find(e => e.kind === 'diaper') || null,
      pump:   events.find(e => e.kind === 'pump') || null,
    },
    today: buildDays(events, now, 1)[0].totals,
    tummy: tummyToday(events.filter(e => e.source === 'tap'), { now, birthDate: owner?.baby_dob }),
    wake:  wakeNow(events, { now, birthDate: owner?.baby_dob }),
    sleepGuesses: guessSleeps(events, { now, since: now - DAY, dismissed })
      .reverse().slice(0, 3)
      .map(g => ({ key: g.key, start: g.start, end: g.end, minutes: g.minutes, reason: guessReason(g, clock) })),
  };
}

export async function dismissSleepGuess(supabase, babyId, key) {
  if (!/^\d+-\d+$/.test(String(key))) throw new LogError('Invalid request');
  const { error } = await supabase.from('sleep_guess_dismissed')
    .upsert({ baby_id: babyId, guess_key: key }, { ignoreDuplicates: true });
  if (error) throw new LogError('Could not save. The database setup step may be missing', 500);
}

const PAGE = 1000; // Supabase returns at most this many rows per request

export async function getReport(supabase, babyId, dayCount, now = Date.now()) {
  const since = iso(now - (dayCount + 1) * DAY);
  const events = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await must(supabase.from('baby_events_effective')
      .select('id, kind, start_at, end_at, detail, logged_by')
      .eq('baby_id', babyId)
      .in('kind', ['sleep', 'feed', 'diaper', 'pump', 'tummy'])
      .gte('start_at', since)
      .order('start_at', { ascending: true }).order('id', { ascending: true })
      .range(from, from + PAGE - 1));
    events.push(...rows);
    if (rows.length < PAGE) break;
  }
  const people = await must(supabase.from('users').select('id, name, baby_dob')
    .or(`id.eq.${babyId},linked_user_id.eq.${babyId}`));
  const dob = people.find(u => String(u.id) === String(babyId))?.baby_dob;
  return {
    now,
    tummyGoal: goalFor(dob, now),
    wakeGuide: guideFor(dob, now),
    days: buildDays(events, now, dayCount),
    names: people.length > 1
      ? Object.fromEntries(people.map(u => [String(u.id), (u.name || 'Caregiver').split(' ')[0]]))
      : {},
  };
}

function isProUser(user, now) {
  if (user?.plan !== 'pro') return false;
  return !user.plan_expires_at || new Date(user.plan_expires_at).getTime() > now;
}

// ── Validate ──────────────────────────────────────────────────────────────────

function parseTime(value, now, label) {
  const ms = new Date(value).getTime();
  if (!value || Number.isNaN(ms)) throw new LogError(`Enter a valid ${label}`);
  if (ms > now + 2 * MINUTE) throw new LogError(`The ${label} is in the future`);
  return ms;
}

function optionalNumber(value, max, label) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > max) throw new LogError(`${label} must be between 1 and ${max}`);
  return Math.round(n);
}

function buildDetail(kind, d = {}) {
  if (kind === 'feed') {
    if (d.type === 'latch') {
      const mins = optionalNumber(d.duration_min, 180, 'Minutes');
      const side = ['left', 'right', 'both'].includes(d.side) ? d.side : null;
      return { type: 'latch', ...(side && { side }), ...(mins && { duration_min: mins }) };
    }
    if (d.type === 'formula' || d.type === 'breast') {
      const ml = optionalNumber(d.amount_ml, 500, 'Amount (ml)');
      return { type: d.type, ...(ml && { amount_ml: ml }) };
    }
    throw new LogError('Choose a feed type');
  }
  if (kind === 'diaper') {
    if (!d.wet && !d.dirty) throw new LogError('Choose wet, dirty or both');
    return { ...(d.wet && { wet: true }), ...(d.dirty && { dirty: true }) };
  }
  if (kind === 'pump') {
    const ml = optionalNumber(d.total_ml, 1000, 'Amount (ml)');
    return ml ? { total_ml: ml } : null;
  }
  return null;
}

// ── Write ─────────────────────────────────────────────────────────────────────

export async function logEvent(supabase, babyId, body, now = Date.now()) {
  const { kind } = body;
  if (!['sleep', 'wake', 'feed', 'diaper', 'pump', 'tummy', 'tummy_end'].includes(kind)) throw new LogError('Unknown activity');

  const at = parseTime(body.at, now, 'time');
  const caregivers = await must(supabase.from('users').select('id, plan, plan_expires_at')
    .or(`id.eq.${babyId},linked_user_id.eq.${babyId}`));
  const loggedBy = caregivers.find(u => String(u.id) === String(body.loggedBy))?.id ?? null;

  if (kind === 'wake') return wake(supabase, babyId, at, loggedBy);
  if (kind === 'tummy_end') return tummyEnd(supabase, babyId, at, body.minutes);
  if (kind === 'tummy') {
    const end = body.endAt ? parseTime(body.endAt, now, 'end time') : null;
    return tummy(supabase, babyId, { baby_id: babyId, source: 'tap', logged_by: loggedBy, precision_min: 1, kind }, at, end);
  }

  const row = {
    baby_id: babyId, source: 'tap', logged_by: loggedBy, precision_min: 1,
    kind, start_at: iso(at), detail: buildDetail(kind, body.detail),
  };

  if (kind === 'sleep') {
    const end = body.endAt ? parseTime(body.endAt, now, 'wake time') : null;
    return sleep(supabase, babyId, row, at, end);
  }
  if (kind === 'pump' && !isProUser(caregivers.find(u => String(u.id) === String(babyId)), now)) {
    throw new LogError('Pump logging is a Pro feature', 403);
  }

  if (await isDuplicate(supabase, babyId, row, at)) return { message: 'Already logged', duplicate: true };

  let message = 'Logged';
  const merged = kind === 'feed' && row.detail.amount_ml ? await mergeBottle(supabase, babyId, row, at) : null;
  if (merged) message = `Added to the ${clock(merged.start_at)} feed: ${merged.totalMl}ml`;
  else await must(supabase.from('baby_events').insert(row));

  if (kind !== 'pump') await closeSleepAt(supabase, babyId, at);
  return { message };
}

const openSleep = (supabase, babyId) => must(supabase.from('baby_events')
  .select('id, start_at, detail')
  .eq('baby_id', babyId).eq('kind', 'sleep').eq('source', 'tap').is('end_at', null)
  .maybeSingle());

async function closeSleepAt(supabase, babyId, at) {
  const open = await openSleep(supabase, babyId);
  if (!open || new Date(open.start_at).getTime() >= at) return;
  await must(supabase.from('baby_events').update({ end_at: iso(at) }).eq('id', open.id));
}

async function wake(supabase, babyId, at, loggedBy) {
  const open = await openSleep(supabase, babyId);
  if (!open) return { message: 'Already awake', duplicate: true };
  if (new Date(open.start_at).getTime() >= at) throw new LogError(`Wake time must be after ${clock(open.start_at)}`);
  // ended_by is what the bot's Undo looks for.
  const detail = loggedBy ? { ...open.detail, ended_by: String(loggedBy) } : open.detail;
  await must(supabase.from('baby_events').update({ end_at: iso(at), detail }).eq('id', open.id).is('end_at', null));
  return { message: `Awake at ${clock(at)}` };
}

async function sleep(supabase, babyId, row, at, end) {
  if (end !== null && end <= at) throw new LogError('Wake time must be after the sleep time');

  const open = await openSleep(supabase, babyId);
  const openStart = open && new Date(open.start_at).getTime();
  if (open && (end === null || end > openStart)) {
    return { message: `Already asleep since ${clock(open.start_at)}`, duplicate: true };
  }

  const [overlap] = await must(supabase.from('baby_events').select('start_at, end_at')
    .eq('baby_id', babyId).eq('kind', 'sleep').eq('source', 'tap')
    .lt('start_at', iso(end ?? at + MINUTE)).gt('end_at', iso(at)).limit(1));
  if (overlap) {
    return { message: `Already logged: ${clock(overlap.start_at)} – ${clock(overlap.end_at)}`, duplicate: true };
  }

  let endAt = end === null ? null : iso(end);
  if (endAt === null) {
    const [next] = await must(supabase.from('baby_events').select('start_at')
      .eq('baby_id', babyId).in('kind', ['feed', 'diaper']).gt('start_at', iso(at))
      .order('start_at', { ascending: true }).limit(1));
    endAt = next?.start_at ?? null;
  }

  const { error } = await supabase.from('baby_events').insert({ ...row, end_at: endAt });
  if (error?.code === UNIQUE_VIOLATION) return { message: 'Already asleep', duplicate: true };
  if (error) throw error;
  return { message: endAt ? `Slept ${clock(at)} – ${clock(endAt)}` : `Asleep from ${clock(at)}` };
}

// ── Tummy time ───────────────────────────────────────────────────────────────
// Same rows as the bot's tummy.js: start_at, end_at (null while the timer runs).

const openTummy = (supabase, babyId) => must(supabase.from('baby_events')
  .select('id, start_at')
  .eq('baby_id', babyId).eq('kind', 'tummy').eq('source', 'tap').is('end_at', null)
  .maybeSingle());

async function tummy(supabase, babyId, row, at, end) {
  if (end === null) {
    const { error } = await supabase.from('baby_events').insert({ ...row, start_at: iso(at), end_at: null });
    if (error?.code === UNIQUE_VIOLATION) return { message: 'The tummy timer is already running', duplicate: true };
    if (error) throw error;
    await closeSleepAt(supabase, babyId, at);
    return { message: `Tummy time started ${clock(at)}` };
  }
  const minutes = Math.round((end - at) / MINUTE);
  if (minutes < 1) throw new LogError('The end time must be after the start');
  if (minutes > MAX_SESSION_MIN) throw new LogError('That’s over an hour. Check the times');
  const [same] = await must(supabase.from('baby_events').select('id')
    .eq('baby_id', babyId).eq('kind', 'tummy').eq('source', 'tap')
    .lt('start_at', iso(end)).gt('end_at', iso(at)).limit(1));
  if (same) return { message: 'Already logged', duplicate: true };
  await must(supabase.from('baby_events').insert({ ...row, start_at: iso(at), end_at: iso(end) }));
  await closeSleepAt(supabase, babyId, at);
  return { message: `${minutes} min of tummy time logged` };
}

// Stops the running timer now, or `minutes` after it started.
async function tummyEnd(supabase, babyId, at, minutes) {
  const open = await openTummy(supabase, babyId);
  if (!open) return { message: 'No tummy timer running', duplicate: true };
  const start = new Date(open.start_at).getTime();
  const mins = optionalNumber(minutes, MAX_SESSION_MIN, 'Minutes');
  const end = mins ? Math.min(at, start + mins * MINUTE) : at;
  if (end <= start) throw new LogError(`The end time must be after ${clock(start)}`);
  await must(supabase.from('baby_events').update({ end_at: iso(end) }).eq('id', open.id).is('end_at', null));
  return { message: `${Math.max(1, Math.round((end - start) / MINUTE))} min of tummy time ✓` };
}

async function isDuplicate(supabase, babyId, row, at) {
  const minute = Math.floor(at / MINUTE) * MINUTE;
  const same = await must(supabase.from('baby_events').select('detail')
    .eq('baby_id', babyId).eq('kind', row.kind).eq('source', 'tap')
    .gte('start_at', iso(minute)).lt('start_at', iso(minute + MINUTE)));
  return same.some(e => row.kind !== 'feed' || e.detail?.type === row.detail.type);
}

async function mergeBottle(supabase, babyId, row, at) {
  const [prev] = await must(supabase.from('baby_events').select('id, detail, start_at')
    .eq('baby_id', babyId).eq('kind', 'feed').eq('source', 'tap').not('detail', 'is', null)
    .gte('start_at', iso(at - 30 * MINUTE)).lte('start_at', iso(at))
    .order('start_at', { ascending: false }).limit(1));
  if (!prev?.detail?.amount_ml || prev.detail.type !== row.detail.type) return null;

  const parts = [
    ...(prev.detail.parts ?? [{ amount_ml: prev.detail.amount_ml, t: prev.start_at }]),
    { amount_ml: row.detail.amount_ml, t: row.start_at },
  ];
  const totalMl = parts.reduce((s, p) => s + p.amount_ml, 0);
  await must(supabase.from('baby_events')
    .update({ detail: { ...prev.detail, amount_ml: totalMl, parts } }).eq('id', prev.id));
  return { totalMl, start_at: prev.start_at };
}
