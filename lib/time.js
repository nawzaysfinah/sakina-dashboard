const SGT_MS = 8 * 3600 * 1000;
const DAY_MS = 24 * 3600 * 1000;

const shifted = (ts) => new Date(new Date(ts).getTime() + SGT_MS);

export const sgtDate = (ts) => shifted(ts).toISOString().slice(0, 10);

export function sgtDayBounds(ts) {
  const start = new Date(`${sgtDate(ts)}T00:00:00+08:00`).getTime();
  return { start, end: start + DAY_MS };
}

// Value for <input type="datetime-local">, always SGT whatever the device timezone.
export const toSgtInput   = (ts) => shifted(ts).toISOString().slice(0, 16);
export const fromSgtInput = (v)  => new Date(`${v}:00+08:00`);

// Hand-rolled: Intl output differs between Node and browsers and breaks hydration.
export function clock(ts) {
  const d = shifted(ts);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
}

export function dayLabel(ts) {
  const [, d, m] = shifted(ts).toUTCString().split(' ');
  return `${shifted(ts).toUTCString().slice(0, 3)} ${+d} ${m}`;
}

export function span(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function ago(ts, now) {
  const ms = now - new Date(ts).getTime();
  if (ms < 60000) return 'just now';
  if (ms >= 2 * DAY_MS) return `${Math.floor(ms / DAY_MS)}d ago`;
  return `${span(ms)} ago`;
}
