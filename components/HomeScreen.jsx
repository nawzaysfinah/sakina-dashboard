'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ActivityCard from './ActivityCard';
import BottomNav from './BottomNav';
import LogModal from './LogModal';
import { ago, clock, dayLabel, mins, span } from '../lib/time';
import { statusFor } from '../lib/wakeWindow';

const POLL_MS = 30 * 1000;
const WHO_KEY = 'sakina_logged_by';

const join = (...parts) => parts.filter(Boolean).join(', ');

const STALE_MS = 30 * 60 * 1000; // matches STALE_TIMER_MIN in lib/tummyTime.js

function tummyLines(t, now) {
  if (!t) return [];
  if (t.running) return [`On tummy ${span(now - new Date(t.running.start_at))}, since ${clock(t.running.start_at)}`, `Today ${t.minutes} of ${t.goal} min`];
  return [
    `Today ${t.minutes} of ${t.goal} min${t.minutes >= t.goal ? ' 🎉' : ''}`,
    t.last && `Last ${ago(t.last.end_at, now)}, ${Math.max(1, Math.round((new Date(t.last.end_at) - new Date(t.last.start_at)) / 60000))} min`,
  ];
}

// The wake window, worked out again on each tick so it never lags the poll.
function wakeInfo(wake, openSleep, now) {
  if (openSleep || !wake?.usual) return null;
  const awake = (now - wake.since) / 60000;
  const u = wake.usual;
  const status = statusFor(awake, u);
  const line = {
    ok:   `Next sleep around ${clock(wake.sleepAt)}`,
    soon: `Tired signs soon. Sleep around ${clock(wake.sleepAt)}`,
    due:  `Ready for sleep, usually awake ${mins(u.minutes)}`,
    over: `Awake longer than usual (${mins(u.minutes)})`,
  }[status];
  return {
    line,
    meter: {
      value: Math.min(1, awake / u.minutes),
      label: u.learned ? `Usual wake window ${mins(u.minutes)}` : `Age guide ${mins(u.low)} to ${mins(u.high)} awake`,
      text: `Awake ${mins(Math.round(awake))} of a usual ${mins(u.minutes)}`,
    },
  };
}

function describe({ last, openSleep, today, tummy }, now, wake) {
  const s = last.sleep, l = last.latch, b = last.bottle, d = last.diaper, p = last.pump;
  const milk = { formula: 'Formula', breast: 'Breast milk' }[b?.detail?.type];
  const nappy = d && [d.detail?.wet && 'Wet', d.detail?.dirty && 'Dirty'].filter(Boolean).join(' + ');
  return {
    sleep: [
      openSleep ? `Asleep ${span(now - new Date(openSleep.start_at))}, since ${clock(openSleep.start_at)}`
        : s && join(`Awake ${span(now - new Date(s.end_at))}`, `slept ${span(new Date(s.end_at) - new Date(s.start_at))}`),
      wake?.line,
      today.sleep > 0 && `Today ${mins(today.sleep)}`,
    ],
    latch: [
      l && ago(l.start_at, now),
      l && join(l.detail.duration_min && `${l.detail.duration_min}m`, l.detail.side),
      today.nursing > 0 && join(`Today ${today.nursing}×`, today.nursingMin > 0 && mins(today.nursingMin)),
    ],
    bottle: [
      b && ago(b.start_at, now),
      b && join(b.detail?.amount_ml && `${b.detail.amount_ml}ml`, milk),
      today.bottle + today.untyped > 0 && join(`Today ${today.bottle + today.untyped}×`, today.milk > 0 && `${today.milk}ml`),
    ],
    diaper: [
      d && join(ago(d.start_at, now), nappy),
      today.nappies > 0 && `Today ${today.wet} wet, ${today.dirty} dirty`,
    ],
    tummy: tummyLines(tummy, now),
    pump: [
      p && join(ago(p.start_at, now), p.detail?.total_ml && `${p.detail.total_ml}ml`),
      today.pumps > 0 && join(`Today ${today.pumps}×`, today.pumped > 0 && `${today.pumped}ml`),
    ],
  };
}

export default function HomeScreen({ initialData }) {
  const [data, setData]   = useState(initialData);
  const [now, setNow]     = useState(initialData.now);
  const [modal, setModal] = useState(null);
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const [toast, setToast] = useState('');
  const [who, setWho]     = useState('');
  const [initial, setInitial] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  const toastTimer        = useRef();

  const refresh = useCallback(async () => {
    setNow(Date.now());
    try {
      const res = await fetch('/api/today', { cache: 'no-store' });
      if (res.status === 401) { window.location.href = '/login'; return; }
      if (!res.ok) throw new Error();
      setData(await res.json());
      setStale(false);
    } catch {
      setStale(true);
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(WHO_KEY);
    if (initialData.caregivers.some(c => c.id === saved)) setWho(saved);
    else if (initialData.caregivers.length === 1) setWho(initialData.caregivers[0].id);
  }, [initialData.caregivers]);

  useEffect(() => {
    const tick = () => { if (!document.hidden) refresh(); };
    const id = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [refresh]);

  const open  = (kind, prefill = null) => { setError(''); setInitial(prefill); setModal(kind); };
  const close = useCallback(() => setModal(null), []);

  async function notAsleep(key) {
    setHidden(prev => new Set(prev).add(key));
    try {
      const res = await fetch('/api/sleep-guess', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
    } catch (e) {
      setHidden(prev => { const next = new Set(prev); next.delete(key); return next; });
      setError(e.message || 'No connection. Nothing was saved');
    }
  }

  async function save(body) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, loggedBy: who || null }),
      });
      const out = await res.json();
      if (!res.ok) { setError(out.error); return; }
      setModal(null);
      setToast(out.message);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(''), 3500);
      await refresh();
    } catch {
      setError('No connection. Nothing was saved');
    } finally {
      setBusy(false);
    }
  }

  const wake  = wakeInfo(data.wake, data.openSleep, now);
  const lines = describe(data, now, wake);
  const card  = (kind) => ({ lines: lines[kind].some(Boolean) ? lines[kind] : ['Tap to log'], onClick: () => open(kind) });
  const { openSleep, nextFeedAt } = data;
  const tummyRun = data.tummy?.running;
  // A timer left running for a while: ask how long it really was.
  const stopTummy = () => (now - new Date(tummyRun.start_at) > STALE_MS
    ? open('tummy_end')
    : save({ kind: 'tummy_end', at: new Date().toISOString() }));
  const guesses = (data.sleepGuesses || []).filter(g => !hidden.has(g.key));

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-lg px-4 pb-28">
        <header className="flex items-center justify-between py-4">
          <div>
            <h1 className="font-title text-2xl">{data.babyName}</h1>
            <p className="text-sm text-soft">{dayLabel(now)}</p>
          </div>
          {data.caregivers.length > 1 && (
            <label className="text-sm text-soft">
              Logging as{' '}
              <select value={who} onChange={e => { setWho(e.target.value); localStorage.setItem(WHO_KEY, e.target.value); }}
                className="ml-1 rounded-lg bg-surface px-2 py-2 text-base font-semibold text-ink">
                <option value="" disabled>Choose</option>
                {data.caregivers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
        </header>

        {stale && <p role="status" className="mb-3 rounded-xl border border-danger px-4 py-2 text-sm font-semibold text-danger">Can’t refresh. This may be out of date.</p>}

        {nextFeedAt && (
          <section className="mb-3 overflow-hidden rounded-2xl bg-surface">
            <h2 className="inline-block rounded-br-2xl bg-leaf px-4 py-2 text-sm font-bold text-[#2c2016]">Next feed</h2>
            <div className="px-4 pb-4 pt-2">
              <p className="text-lg font-bold">{nextFeedAt > now ? `In ${span(nextFeedAt - now)}` : 'Due now'}</p>
              <p className="text-sm text-soft">Predicted near <strong>{clock(nextFeedAt)}</strong></p>
            </div>
          </section>
        )}

        {guesses.length > 0 && (() => {
          // One at a time, newest first, so the logging buttons stay in reach.
          const g = guesses[0];
          return (
            <section aria-labelledby="guess-title" className="mb-3 rounded-2xl border-2 border-card-sleep bg-surface p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 id="guess-title" className="text-lg font-bold">Was {data.babyName} asleep?</h2>
                {guesses.length > 1 && <span className="text-sm text-soft">{guesses.length - 1} more to check</span>}
              </div>
              <p className="mt-1 text-xl font-bold">{clock(g.start)} – {clock(g.end)} <span className="text-base font-medium text-soft">({mins(g.minutes)})</span></p>
              <p className="text-sm text-soft">Nothing logged {g.reason}.</p>
              <button disabled={busy} onClick={() => save({ kind: 'sleep', at: new Date(g.start).toISOString(), endAt: new Date(g.end).toISOString() })}
                className="mt-3 min-h-[3rem] w-full rounded-xl bg-brand font-bold text-on-brand disabled:opacity-50">Yes, log it</button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button onClick={() => open('sleep', { at: g.start, endAt: g.end })}
                  className="min-h-[3rem] rounded-xl border border-line font-semibold">Change times</button>
                <button onClick={() => notAsleep(g.key)}
                  className="min-h-[3rem] rounded-xl border border-line font-semibold text-soft">Not asleep</button>
              </div>
            </section>
          );
        })()}

        <main className="space-y-3">
          <ActivityCard icon="sleep" label="Sleep" color="bg-card-sleep text-on-card" {...card('sleep')}
            onClick={() => open(openSleep ? 'wake' : 'sleep')} meter={wake?.meter}
            action={openSleep && { label: 'Woke up now', busy, onClick: () => save({ kind: 'wake', at: new Date().toISOString() }) }} />
          <div className="grid grid-cols-2 gap-3">
            <ActivityCard narrow icon="nursing" label="Nursing" color="bg-card-nursing text-on-card" {...card('latch')} />
            <ActivityCard narrow icon="bottle" label="Bottle" color="bg-card-bottle text-on-bottle" {...card('bottle')} />
          </div>
          <ActivityCard icon="nappy" label="Nappy" color="bg-card-nappy text-on-card" {...card('diaper')} />
          {data.tummy && (
            <ActivityCard icon="tummy" label="Tummy time" color="bg-card-tummy text-on-card" actionText="text-card-tummy"
              lines={lines.tummy} onClick={() => (tummyRun ? stopTummy() : open('tummy'))}
              action={tummyRun
                ? { label: 'Done', busy, onClick: stopTummy }
                : { label: 'Start timer', busy, onClick: () => save({ kind: 'tummy', at: new Date().toISOString() }) }} />
          )}
          {data.pro && <ActivityCard icon="pump" label="Pumping" color="bg-card-pump text-on-card" {...card('pump')} />}
        </main>
        {error && !modal && <p role="alert" className="mt-3 text-center font-semibold text-danger">{error}</p>}
      </div>

      <BottomNav active="home" />

      {modal && <LogModal kind={modal} initial={initial} busy={busy} error={error} onClose={close} onSave={save} />}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 text-center">
        {toast && <span className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-page">{toast}</span>}
      </div>
    </div>
  );
}
