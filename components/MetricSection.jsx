import Icon from './icons';
import { useScrub } from './useScrub';
import { DayAxis } from './RhythmChart';

function niceTop(max, steps) {
  return steps.find(s => s >= max) ?? Math.ceil(max / steps.at(-1)) * steps.at(-1);
}

export default function MetricSection({ icon, title, value, unit, facts, days, series, steps, axis, selected, onSelect, band, empty }) {
  const scrub  = useScrub(days.length, selected, onSelect);
  const totals = days.map(d => series.reduce((s, x) => s + d.totals[x.key], 0));
  const top    = niceTop(Math.max(...totals, band ? band[1] * 1.15 : 0, 1), steps);

  return (
    <section className="border-t border-line px-4 py-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 self-center text-lg font-bold">
          <Icon name={icon} className="h-6 w-6" strokeWidth={2} style={{ color: `var(--${series[0].color})` }} />{title}
        </h2>
        <p className="text-right">
          <span className="text-3xl font-bold">{value ?? '–'}</span>
          {value && <span className="ml-1 text-sm text-soft">{unit}</span>}
        </p>
      </div>
      <div className="mt-1 min-h-[2.5rem] text-right text-sm text-soft">
        {facts.filter(Boolean).map(f => <p key={f}>{f}</p>)}
      </div>
      <div className="mt-3 flex">
        <div className="relative h-24 w-11 shrink-0 text-xs text-soft">
          <span className="absolute right-2 top-0 -translate-y-1/2">{axis(top)}</span>
          <span className="absolute bottom-0 right-2 translate-y-1/2">0</span>
        </div>
        <div {...scrub} aria-label={`${title} by day`} aria-valuetext={`${axis(totals[selected ?? days.length - 1])}`}
          className="relative flex h-24 flex-1 cursor-pointer items-end">
          {band && (
            <div className="absolute inset-x-0 border-y border-dashed bg-line" aria-hidden="true"
              style={{ bottom: `${(band[0] / top) * 100}%`, height: `${((band[1] - band[0]) / top) * 100}%`, borderColor: 'var(--soft)' }} />
          )}
          {empty && <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-soft">{empty}</p>}
          <div className="absolute inset-x-0 top-0 h-px bg-line" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-line" />
          {days.map((d, i) => (
            <div key={d.date} className="relative flex h-full flex-1 flex-col-reverse items-center gap-[2px]"
              style={{ opacity: selected === null ? (d.isToday ? 0.5 : 1) : selected === i ? 1 : 0.35 }}>
              {series.filter(s => d.totals[s.key] > 0).map((s, n, all) => (
                <div key={s.key} className={n === all.length - 1 ? 'rounded-t-[4px]' : ''}
                  style={{ width: 'min(24px, calc(100% - 3px))', height: `${(d.totals[s.key] / top) * 100}%`, background: `var(--${s.color})` }} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <DayAxis days={days} selected={selected} />
      {series.length > 1 && (
        <ul className="ml-11 mt-2 flex gap-4 text-sm text-soft">
          {series.map(s => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm" style={{ background: `var(--${s.color})` }} />{s.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
