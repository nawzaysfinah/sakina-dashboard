'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNav from './BottomNav';
import DayView from './DayView';
import Icon from './icons';
import MetricSection from './MetricSection';
import RhythmChart from './RhythmChart';
import { average } from '../lib/reports';
import { dayLabel, mins } from '../lib/time';

const RANGES = [['day', 'Day'], [7, '7 days'], [14, '14 days'], [30, '30 days']];
const HOUR_STEPS  = [4, 8, 12, 16, 20, 24].map(h => h * 60);
const COUNT_STEPS = [4, 8, 12, 16, 20];
const ML_STEPS    = [100, 200, 400, 600, 800, 1000, 1200];
const MIN_STEPS   = [15, 30, 45, 60, 90, 120];
const WAKE_STEPS  = [60, 120, 180, 240, 300];

const round1 = (n) => String(Math.round(n * 10) / 10);

export default function ReportsScreen({ now, days, names, tummyGoal, wakeGuide }) {
  const [range, setRange]       = useState(7);
  const [selected, setSelected] = useState(null);
  const [dayIndex, setDayIndex] = useState(days.length - 1);
  const [hidden, setHidden]     = useState(() => new Set());
  const router = useRouter();

  useEffect(() => {
    const onShow = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [router]);

  const pick = (r) => { setRange(r); setSelected(null); window.scrollTo(0, 0); };
  const openDay = (i) => { setDayIndex(i); setRange('day'); window.scrollTo(0, 0); };
  const toggle = (id) => setHidden(prev => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <div className="mx-auto min-h-screen max-w-lg pb-40">
      <h1 className="px-4 pb-3 pt-4 font-title text-2xl">Reports</h1>
      {range === 'day'
        ? <DayView day={days[dayIndex]} names={names} now={now}
            onPrev={dayIndex > 0 ? () => setDayIndex(dayIndex - 1) : null}
            onNext={dayIndex < days.length - 1 ? () => setDayIndex(dayIndex + 1) : null} />
        : <Trends key={range} all={days} range={range} selected={selected} onSelect={setSelected} tummyGoal={tummyGoal} wakeGuide={wakeGuide}
            hidden={hidden} onToggle={toggle} onOpenDay={openDay} />}

      <BottomNav active="reports">
        <div role="group" aria-label="Period" className="flex gap-1 px-3 pt-2">
          {RANGES.map(([id, label]) => (
            <button key={id} aria-pressed={range === id} onClick={() => pick(id)}
              className={`min-h-[2.75rem] flex-1 rounded-xl text-sm font-semibold ${range === id ? 'bg-brand text-on-brand' : 'text-ink'}`}>
              {label}
            </button>
          ))}
        </div>
      </BottomNav>
    </div>
  );
}

function Trends({ all, range, selected, onSelect, hidden, onToggle, onOpenDay, tummyGoal, wakeGuide }) {
  const { days, avg, prev } = useMemo(() => {
    const shown = all.slice(-range);
    return { days: shown, avg: average(shown), prev: average(all.slice(-range * 2 + 1, -range)) };
  }, [all, range]);

  const day  = selected === null ? null : days[selected];
  const v    = day ? day.totals : avg;
  const unit = day ? '' : 'a day';
  const has  = (key) => v[key] !== null && v[key] > 0;

  const change = (key, format, small) => {
    if (day || avg[key] === null || prev[key] === null || prev.days < (range - 1) / 2) return null;
    const diff = avg[key] - prev[key];
    const than = `the ${range - 1} days before`;
    return Math.abs(diff) < small ? `About the same as ${than}` : `${format(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${than}`;
  };
  const common = { days, selected, onSelect, unit };

  return (
    <>
      <section className="pb-6 pl-1 pr-4">
        <div className="mb-3 flex min-h-[2.75rem] items-center justify-between pl-3">
          {day ? (
            <>
              <p className="text-lg font-bold">{day.isToday ? 'Today so far' : dayLabel(day.start)}</p>
              <div className="flex items-center">
                <button onClick={() => onOpenDay(all.indexOf(day))} className="min-h-[2.75rem] rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand">See this day</button>
                <button onClick={() => onSelect(null)} aria-label="Back to averages" className="flex h-11 w-11 items-center justify-center text-soft"><Icon name="close" className="h-5 w-5" /></button>
              </div>
            </>
          ) : (
            <p className="text-sm text-soft">
              {avg.days === 0 ? 'Averages appear after the first full day.'
                : `Average of ${avg.days} full day${avg.days === 1 ? '' : 's'}. Tap a day to see its numbers.`}
            </p>
          )}
        </div>
        <RhythmChart days={days} selected={selected} onSelect={onSelect} hidden={hidden} onToggle={onToggle} />
      </section>

      <div className="border-b border-line bg-surface">
        <MetricSection {...common} icon="sleep" title="Sleep" value={has('sleep') ? mins(v.sleep) : null}
          facts={[has('sleep') && `Night ${mins(v.night)}, day ${mins(v.sleep - v.night)}`,
                  day ? has('longest') && `Longest stretch ${mins(v.longest)}` : change('sleep', mins, 10)]}
          series={[{ key: 'sleep', color: 'sleep' }]} steps={HOUR_STEPS} axis={n => `${Math.round(n / 60)}h`} />

        <MetricSection {...common} unit={day ? '' : 'typical'} icon="wake" title="Wake windows" value={has('wake') ? mins(Math.round(v.wake)) : null}
          facts={[has('wake') && (day
                    ? `${v.wakeCount} between daytime sleeps, ${mins(v.wakeShort)} to ${mins(v.wakeLong)}`
                    : 'Typical time awake between daytime sleeps'),
                  wakeGuide && `Shaded: guide for this age, ${mins(wakeGuide.low)} to ${mins(wakeGuide.high)}`,
                  change('wake', n => mins(Math.round(n)), 10)]}
          series={[{ key: 'wake', color: 'wake' }]} steps={WAKE_STEPS} axis={n => `${n / 60}h`}
          band={wakeGuide && [wakeGuide.low, wakeGuide.high]}
          empty={!days.some(d => d.totals.wake) && 'Log sleeps with start and end times to see wake windows'} />

        <MetricSection {...common} icon="nursing" title="Feeds" value={has('feeds') ? round1(v.feeds) : null}
          facts={[!day && has('feeds') && `About every ${mins(1440 / v.feeds)}`,
                  has('nursingMin') && `Nursing ${mins(v.nursingMin)}${day ? '' : ' a day'}`,
                  change('feeds', round1, 0.3)]}
          series={[{ key: 'nursing', color: 'nursing', label: 'Nursing' }, { key: 'bottle', color: 'bottle', label: 'Bottle' },
                   ...(days.some(d => d.totals.untyped) ? [{ key: 'untyped', color: 'soft', label: 'Type not logged' }] : [])]}
          steps={COUNT_STEPS} axis={n => n} />

        <MetricSection {...common} icon="bottle" title="Milk" value={has('milk') ? `${Math.round(v.milk)}ml` : null}
          facts={[has('formula') && has('breast') && `Formula ${Math.round(v.formula)}ml, breast milk ${Math.round(v.breast)}ml`,
                  change('milk', n => `${Math.round(n)}ml`, 15)]}
          series={[{ key: 'milk', color: 'bottle' }]} steps={ML_STEPS} axis={n => `${n}ml`} />

        <MetricSection {...common} icon="nappy" title="Nappies" value={has('nappies') ? round1(v.nappies) : null}
          facts={[has('nappies') && `${round1(v.wet)} wet, ${round1(v.dirty)} dirty`, change('nappies', round1, 0.3)]}
          series={[{ key: 'nappies', color: 'nappy' }]} steps={COUNT_STEPS} axis={n => n} />

        <MetricSection {...common} icon="tummy" title="Tummy time" value={has('tummy') ? mins(Math.round(v.tummy)) : null}
          facts={[tummyGoal && `Dashed line: goal for this age, about ${tummyGoal} min a day`,
                  !day && has('tummy') && 'Average of the days with tummy time logged',
                  change('tummy', n => mins(Math.round(n)), 5)]}
          series={[{ key: 'tummy', color: 'tummy' }]} steps={MIN_STEPS} axis={n => `${n}m`}
          band={tummyGoal && [tummyGoal, tummyGoal]}
          empty={!days.some(d => d.totals.tummy) && 'Start the tummy timer on Home to see it here'} />

        <NumbersTable days={days} />
      </div>
    </>
  );
}

function NumbersTable({ days }) {
  const cols = [
    ['Sleep', t => t.sleep ? mins(t.sleep) : '–'], ['Awake', t => t.wake ? mins(t.wake) : '–'], ['Feeds', t => t.feeds || '–'], ['Nursing', t => t.nursingMin ? mins(t.nursingMin) : '–'],
    ['Milk', t => t.milk ? `${t.milk}ml` : '–'], ['Wet', t => t.nappies ? t.wet : '–'], ['Dirty', t => t.nappies ? t.dirty : '–'],
    ['Tummy', t => t.tummy ? mins(t.tummy) : '–'],
  ];
  return (
    <details className="border-t border-line">
      <summary className="min-h-[3.5rem] cursor-pointer px-4 py-4 font-semibold text-brand">All the numbers</summary>
      <div className="overflow-x-auto pb-4">
        <table className="w-full whitespace-nowrap text-sm tabular-nums">
          <thead className="text-soft">
            <tr><th scope="col" className="sticky left-0 bg-surface py-2 pl-4 pr-1 text-left font-semibold">Day</th>
              {cols.map(([c]) => <th key={c} scope="col" className="px-1 py-2 text-right font-semibold last:pr-4">{c}</th>)}</tr>
          </thead>
          <tbody>
            {[...days].reverse().map(d => (
              <tr key={d.date} className="border-t border-line">
                <th scope="row" className="sticky left-0 bg-surface py-2 pl-4 pr-1 text-left font-semibold">{d.isToday ? 'Today' : `${dayLabel(d.start).slice(0, 3)} ${Number(d.date.slice(8))}`}</th>
                {cols.map(([c, f]) => <td key={c} className="px-1 py-2 text-right last:pr-4">{f(d.totals)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
