import Icon from './icons';
import { useScrub } from './useScrub';
import { dayLabel } from '../lib/time';

const HOURS = [[0, '12am'], [6, '6am'], [12, 'Noon'], [18, '6pm'], [24, '12am']];
const pct = (min) => `${(min / 1440) * 100}%`;

export const LAYERS = [
  { id: 'sleep', label: 'Sleep' },
  { id: 'nursing', label: 'Nursing' },
  { id: 'bottle', label: 'Bottle' },
  { id: 'nappy', label: 'Nappy' },
  { id: 'tummy', label: 'Tummy' },
];

const layerOf = (e) => e.kind === 'diaper' ? 'nappy' : e.kind === 'tummy' ? 'tummy' : e.kind !== 'feed' ? null : e.type === 'latch' ? 'nursing' : 'bottle';

export default function RhythmChart({ days, selected, onSelect, hidden, onToggle }) {
  const scrub = useScrub(days.length, selected, onSelect);
  const dense = days.length > 14;
  const gap   = dense ? 1 : 2;

  return (
    <div>
      <div className="flex">
        <div className="relative h-80 w-11 shrink-0 text-xs text-soft">
          {HOURS.map(([h, label]) => (
            <span key={h} className="absolute right-2 -translate-y-1/2" style={{ top: pct(h * 60) }}>{label}</span>
          ))}
        </div>
        <div {...scrub} aria-label="24-hour rhythm by day" aria-valuetext={dayLabel(days[selected ?? days.length - 1].start)}
          className="relative flex h-80 flex-1 cursor-pointer">
          <div className="absolute inset-x-0 top-0 bg-night" style={{ height: pct(7 * 60) }} />
          <div className="absolute inset-x-0 bottom-0 bg-night" style={{ height: pct(5 * 60) }} />
          {HOURS.map(([h]) => <div key={h} className="absolute inset-x-0 h-px bg-line" style={{ top: pct(h * 60) }} />)}
          {days.map((day, i) => (
            <div key={day.date} className="relative flex-1 transition-opacity"
              style={{ margin: `0 ${gap}px`, opacity: selected === null || selected === i ? 1 : 0.35 }}>
              {!hidden.has('sleep') && day.blocks.map(([a, b]) => (
                <div key={a} className="absolute inset-x-0 rounded-[3px] bg-sleep" style={{ top: pct(a), height: pct(b - a) }} />
              ))}
              {day.entries.map(e => {
                const layer = layerOf(e);
                if (!layer || hidden.has(layer)) return null;
                const top = pct((e.at - day.start) / 60000);
                // A session drawn over its length, at least as tall as a feed mark.
                if (layer === 'tummy') {
                  return <div key={e.id} className="absolute inset-x-[15%] rounded-[2px] bg-tummy"
                    style={{ top, height: `max(${dense ? 3 : 4}px, ${pct(Math.max(1, e.mins))})`, boxShadow: '0 0 0 1px var(--page)' }} />;
                }
                return layer === 'nappy'
                  ? <div key={e.id} className="absolute left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-nappy"
                      style={{ top, width: dense ? 5 : 8, height: dense ? 5 : 8, boxShadow: `0 0 0 ${dense ? 1 : 1.5}px var(--page)` }} />
                  : <div key={e.id} className={`absolute inset-x-0 -translate-y-1/2 ${layer === 'nursing' ? 'bg-nursing' : 'bg-bottle'}`}
                      style={{ top, height: dense ? 3 : 4, boxShadow: '0 -1px 0 var(--page), 0 1px 0 var(--page)' }} />;
              })}
            </div>
          ))}
        </div>
      </div>
      <DayAxis days={days} selected={selected} />
      <div className="ml-3 mt-4 grid grid-cols-5 gap-2" role="group" aria-label="Show on chart">
        {LAYERS.map(l => {
          const on = !hidden.has(l.id);
          return (
            <button key={l.id} onClick={() => onToggle(l.id)} aria-pressed={on}
              className={`flex min-h-[3.25rem] flex-col items-center justify-center rounded-xl border text-xs font-semibold ${on ? 'border-line bg-surface text-ink' : 'border-transparent text-soft line-through'}`}>
              <Icon name={l.id} className="h-5 w-5" strokeWidth={2.2} style={{ color: on ? `var(--${l.id})` : undefined }} />
              {l.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DayAxis({ days, selected }) {
  const every = days.length > 14 ? 7 : days.length > 7 ? 2 : 1;
  const last  = days.length - 1;
  return (
    <div className="ml-11 mt-2 flex text-xs text-soft" aria-hidden="true">
      {days.map((d, i) => (
        <div key={d.date} className="relative h-8 flex-1">
          {((last - i) % every === 0) && (
            <span className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-center leading-4 ${selected === i ? 'font-bold text-ink' : ''}`}>
              {dayLabel(d.start).slice(0, days.length > 7 ? 1 : 3)}<br />{Number(d.date.slice(8))}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
