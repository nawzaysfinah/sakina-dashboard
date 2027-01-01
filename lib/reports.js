// The only place daily totals are calculated, so every screen shows the same numbers.
// A day is midnight to midnight SGT, matching the bot's day view.
import { sgtDate } from './time';
import { sessionMinutes } from './tummyTime';
import { spread, wakeGaps } from './wakeWindow';

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const NIGHT = [[0, 7 * 60], [19 * 60, 24 * 60]];

const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));

export function buildDays(events, now, count) {
  const todayStart = new Date(`${sgtDate(now)}T00:00:00+08:00`).getTime();
  const days = [];
  for (let i = count - 1; i >= 0; i--) {
    const start = todayStart - i * DAY;
    days.push({ date: sgtDate(start), start, isToday: i === 0, entries: [], blocks: [], longest: 0, wakes: [] });
  }
  const firstStart = days[0].start;
  const dayAt = (ms) => days[Math.floor((ms - firstStart) / DAY)];

  for (const ev of events) {
    const s = new Date(ev.start_at).getTime();
    const d = ev.detail || {};
    const entry = { id: ev.id, kind: ev.kind, at: s, by: ev.logged_by ? String(ev.logged_by) : null };

    if (ev.kind === 'sleep') {
      const e = ev.end_at ? new Date(ev.end_at).getTime() : now;
      if (e <= s) continue;
      entry.end = ev.end_at ? e : null;
      for (let t = Math.max(s, firstStart); t < e; t = dayAt(t).start + DAY) {
        const day = dayAt(t);
        if (!day) break;
        day.entries.push(entry);
        day.longest = Math.max(day.longest, Math.round((e - s) / MIN));
        day.blocks.push([(t - day.start) / MIN, (Math.min(e, day.start + DAY) - day.start) / MIN]);
      }
      continue;
    }

    const day = s >= firstStart && dayAt(s);
    if (!day) continue;
    if (ev.kind === 'feed') {
      entry.type = ['latch', 'formula', 'breast'].includes(d.type) ? d.type : null;
      entry.ml   = Number(d.amount_ml) || 0;
      entry.mins = Number(d.duration_min) || 0;
      entry.side = d.side || null;
    } else if (ev.kind === 'diaper') {
      entry.wet = !!d.wet;
      entry.dirty = !!d.dirty;
    } else if (ev.kind === 'pump') {
      entry.ml = Number(d.total_ml) || 0;
    } else if (ev.kind === 'tummy') {
      entry.end  = ev.end_at ? new Date(ev.end_at).getTime() : null;
      entry.mins = Math.round(sessionMinutes(ev, now));
    }
    day.entries.push(entry);
  }

  // Daytime wake windows, counted on the day the baby woke up.
  for (const g of wakeGaps(events)) {
    const day = g.day && g.from >= firstStart && dayAt(g.from);
    if (day) day.wakes.push(g.minutes);
  }

  for (const day of days) {
    day.entries.sort((a, b) => a.at - b.at);
    day.blocks = mergeBlocks(day.blocks);
    day.totals = totalsFor(day);
  }
  return days;
}

function mergeBlocks(blocks) {
  const out = [];
  for (const [a, b] of [...blocks].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

function totalsFor({ blocks, entries, longest, wakes }) {
  const sum  = (list, key) => list.reduce((s, e) => s + e[key], 0);
  const feeds   = entries.filter(e => e.kind === 'feed');
  const nappies = entries.filter(e => e.kind === 'diaper');
  const pumps   = entries.filter(e => e.kind === 'pump');
  const tummy   = entries.filter(e => e.kind === 'tummy');
  const ofType  = (t) => feeds.filter(e => e.type === t);
  const wake    = spread(wakes);
  return {
    sleep:   Math.round(blocks.reduce((s, [a, b]) => s + b - a, 0)),
    night:   Math.round(blocks.reduce((s, [a, b]) => s + NIGHT.reduce((n, [c, d]) => n + overlap(a, b, c, d), 0), 0)),
    longest,
    feeds:   feeds.length,
    nursing: ofType('latch').length,
    bottle:  ofType('formula').length + ofType('breast').length,
    untyped: ofType(null).length,
    nursingMin: sum(ofType('latch'), 'mins'),
    formula: sum(ofType('formula'), 'ml'),
    breast:  sum(ofType('breast'), 'ml'),
    milk:    sum(feeds, 'ml'),
    nappies: nappies.length,
    wet:     nappies.filter(e => e.wet).length,
    dirty:   nappies.filter(e => e.dirty).length,
    pumps:   pumps.length,
    pumped:  sum(pumps, 'ml'),
    tummy:   sum(tummy, 'mins'),
    tummySessions: tummy.length,
    // Typical daytime wake window that day (median), and the shortest and longest.
    wake:      wake ? wake.minutes : 0,
    wakeCount: wakes.length,
    wakeShort: wakes.length ? Math.round(Math.min(...wakes)) : 0,
    wakeLong:  wakes.length ? Math.round(Math.max(...wakes)) : 0,
  };
}

// No baby has a day of zero sleep, feeds or nappies, so a zero there means "not logged"
// and is left out. Milk can truly be zero on a nursing day, so it follows feeds.
const LOGGED_WHEN = {
  sleep: 'sleep', night: 'sleep', longest: 'sleep',
  feeds: 'feeds', nursing: 'feeds', bottle: 'feeds', nursingMin: 'feeds', formula: 'feeds', breast: 'feeds', milk: 'feeds',
  nappies: 'nappies', wet: 'nappies', dirty: 'nappies',
  // Days before tummy time was tracked would drag the average to zero.
  tummy: 'tummy',
  wake: 'wake',
};

// Averages per full day; today is still in progress so it never counts.
export function average(days) {
  const full = days.filter(d => !d.isToday);
  const out = {};
  for (const [key, gate] of Object.entries(LOGGED_WHEN)) {
    const logged = full.filter(d => d.totals[gate] > 0);
    out[key] = logged.length ? logged.reduce((s, d) => s + d.totals[key], 0) / logged.length : null;
  }
  out.days = full.filter(d => d.entries.length).length;
  return out;
}
