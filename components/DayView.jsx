import Icon from './icons';
import { clock, dayLabel, mins, span } from '../lib/time';

const pct = (min) => `${(min / 1440) * 100}%`;

function describe(e, now) {
  if (e.kind === 'sleep') {
    return { icon: 'sleep', title: `Slept ${span((e.end ?? now) - e.at)}`, note: e.end ? `${clock(e.at)} to ${clock(e.end)}` : `Since ${clock(e.at)}, still asleep` };
  }
  if (e.kind === 'diaper') {
    return { icon: 'nappy', title: e.wet && e.dirty ? 'Wet and dirty nappy' : e.dirty ? 'Dirty nappy' : 'Wet nappy' };
  }
  if (e.kind === 'pump') return { icon: 'pump', title: e.ml ? `Pumped ${e.ml}ml` : 'Pumped' };
  if (e.kind === 'tummy') {
    return { icon: 'tummy', title: `Tummy time ${mins(e.mins)}`, note: e.end ? `${clock(e.at)} to ${clock(e.end)}` : 'Timer still running' };
  }
  if (e.type === 'latch') {
    return { icon: 'nursing', title: e.mins ? `Nursed ${mins(e.mins)}` : 'Nursed', note: e.side && (e.side === 'both' ? 'Both sides' : `${e.side === 'left' ? 'Left' : 'Right'} side`) };
  }
  const milk = { formula: 'formula', breast: 'breast milk' }[e.type];
  return { icon: 'bottle', title: milk ? `${e.ml ? `${e.ml}ml ` : 'Bottle of '}${milk}` : 'Feed' };
}

export default function DayView({ day, names, now, onPrev, onNext }) {
  const t = day.totals;
  const stats = [
    ['Sleep', t.sleep ? mins(t.sleep) : '–', t.longest > 0 && `Longest ${mins(t.longest)}`],
    ['Feeds', t.feeds || '–', t.nursingMin > 0 && `Nursing ${mins(t.nursingMin)}`],
    ['Milk', t.milk ? `${t.milk}ml` : '–', t.formula > 0 && t.breast > 0 && `${t.formula} formula, ${t.breast} breast`],
    ['Nappies', t.nappies || '–', t.nappies > 0 && `${t.wet} wet, ${t.dirty} dirty`],
    ...(t.wakeCount > 0 ? [['Wake windows', mins(t.wake), t.wakeCount > 1 ? `${t.wakeCount} in the day, ${mins(t.wakeShort)} to ${mins(t.wakeLong)}` : '1 in the day']] : []),
    ...(t.tummy > 0 ? [['Tummy time', mins(t.tummy), `${t.tummySessions} session${t.tummySessions === 1 ? '' : 's'}`]] : []),
  ];
  const entries = [...day.entries].reverse();
  const arrow = 'flex h-12 w-12 items-center justify-center rounded-full text-brand disabled:opacity-25';

  return (
    <>
      <div className="flex items-center justify-between px-2 pb-3">
        <button onClick={onPrev} disabled={!onPrev} aria-label="Previous day" className={arrow}><Icon name="back" /></button>
        <h2 className="text-lg font-bold">{day.isToday ? 'Today, ' : ''}{dayLabel(day.start)}</h2>
        <button onClick={onNext} disabled={!onNext} aria-label="Next day" className={arrow}><Icon name="forward" /></button>
      </div>

      <div className="px-4">
        <div className="relative h-12 overflow-hidden rounded-lg bg-surface" aria-hidden="true">
          <div className="absolute inset-y-0 left-0 bg-night" style={{ width: pct(7 * 60) }} />
          <div className="absolute inset-y-0 right-0 bg-night" style={{ width: pct(5 * 60) }} />
          {day.blocks.map(([a, b]) => <div key={a} className="absolute inset-y-0 bg-sleep" style={{ left: pct(a), width: pct(b - a) }} />)}
          {day.entries.filter(e => e.kind === 'tummy').map(e => (
            <div key={e.id} className="absolute inset-y-2 bg-tummy"
              style={{ left: pct((e.at - day.start) / 60000), width: `max(4px, ${pct(Math.max(1, e.mins))})`, boxShadow: '-1px 0 0 var(--page), 1px 0 0 var(--page)' }} />
          ))}
          {day.entries.filter(e => e.kind === 'feed').map(e => (
            <div key={e.id} className={`absolute inset-y-0 w-1 -translate-x-1/2 ${e.type === 'latch' ? 'bg-nursing' : 'bg-bottle'}`}
              style={{ left: pct((e.at - day.start) / 60000), boxShadow: '-1px 0 0 var(--page), 1px 0 0 var(--page)' }} />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-soft" aria-hidden="true"><span>12am</span><span>6am</span><span>Noon</span><span>6pm</span><span>12am</span></div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-px border-y border-line bg-line">
        {stats.map(([label, value, note]) => (
          <div key={label} className="bg-surface px-4 py-3 [&:last-child:nth-child(odd)]:col-span-2">
            <dt className="text-sm text-soft">{label}</dt>
            <dd className="text-2xl font-bold">{value}</dd>
            {note && <dd className="text-sm text-soft">{note}</dd>}
          </div>
        ))}
      </dl>

      {entries.length === 0 && <p className="px-4 py-12 text-center text-soft">Nothing logged on this day.</p>}
      <ol className="bg-surface">
        {entries.map(e => {
          const { icon, title, note } = describe(e, now);
          const sub = [note, names[e.by] && `by ${names[e.by]}`].filter(Boolean).join(', ');
          return (
            <li key={e.id} className="flex min-h-[3.75rem] items-center gap-3 border-b border-line px-4 py-2">
              <Icon name={icon} className="h-7 w-7 shrink-0" strokeWidth={2} style={{ color: `var(--${icon})` }} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{title}</p>
                {sub && <p className="text-sm text-soft">{sub}</p>}
              </div>
              <time className="text-sm tabular-nums text-soft">{clock(e.at)}</time>
            </li>
          );
        })}
      </ol>
    </>
  );
}
