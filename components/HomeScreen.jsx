'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ActivityCard from './ActivityCard';
import LogModal from './LogModal';
import { ago, clock, dayLabel, span } from '../lib/time';

const POLL_MS = 30 * 1000;
const WHO_KEY = 'sakina_logged_by';

const join = (...parts) => parts.filter(Boolean).join(' • ');

function describe({ last, openSleep, today }, now) {
  const s = last.sleep, l = last.latch, b = last.bottle, d = last.diaper, p = last.pump;
  const milk = { formula: 'Formula', breast: 'Breast milk' }[b?.detail?.type];
  const nappy = d && [d.detail?.wet && 'Wet', d.detail?.dirty && 'Dirty'].filter(Boolean).join(' + ');
  return {
    sleep: [
      openSleep ? `Asleep ${span(now - new Date(openSleep.start_at))} • since ${clock(openSleep.start_at)}`
        : s && join(`Awake ${span(now - new Date(s.end_at))}`, `slept ${span(new Date(s.end_at) - new Date(s.start_at))}`),
      today.sleepMs > 0 && `Today ${span(today.sleepMs)}`,
    ],
    latch: [
      l && ago(l.start_at, now),
      l && join(l.detail.duration_min && `${l.detail.duration_min}m`, l.detail.side),
      today.latches > 0 && join(`Today ${today.latches}×`, today.latchMin > 0 && span(today.latchMin * 60000)),
    ],
    bottle: [
      b && ago(b.start_at, now),
      b && join(b.detail?.amount_ml && `${b.detail.amount_ml}ml`, milk),
      today.bottles > 0 && join(`Today ${today.bottles}×`, today.bottleMl > 0 && `${today.bottleMl}ml`),
    ],
    diaper: [
      d && join(ago(d.start_at, now), nappy),
      today.wet + today.dirty > 0 && `Today ${today.wet} wet • ${today.dirty} dirty`,
    ],
    pump: [
      p && join(ago(p.start_at, now), p.detail?.total_ml && `${p.detail.total_ml}ml`),
      today.pumps > 0 && join(`Today ${today.pumps}×`, today.pumpMl > 0 && `${today.pumpMl}ml`),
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

  const open  = (kind) => { setError(''); setModal(kind); };
  const close = useCallback(() => setModal(null), []);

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

  const lines = describe(data, now);
  const card  = (kind) => ({ lines: lines[kind].some(Boolean) ? lines[kind] : ['Tap to log'], onClick: () => open(kind) });
  const { openSleep, nextFeedAt } = data;

  return (
    <div data-home className="min-h-screen bg-cyan-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100" style={{ colorScheme: 'light dark' }}>
      <div className="mx-auto max-w-lg px-4 pb-28">
        <header className="flex items-center justify-between py-4">
          <div>
            <h1 className="text-xl font-bold">🌿 {data.babyName}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{dayLabel(now)}</p>
          </div>
          {data.caregivers.length > 1 && (
            <label className="text-sm text-slate-600 dark:text-slate-300">
              Logging as{' '}
              <select value={who} onChange={e => { setWho(e.target.value); localStorage.setItem(WHO_KEY, e.target.value); }}
                className="ml-1 rounded-lg bg-white px-2 py-2 text-base font-semibold text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                <option value="" disabled>Choose</option>
                {data.caregivers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
        </header>

        {stale && <p role="status" className="mb-3 rounded-xl bg-amber-200 px-4 py-2 text-sm font-semibold text-slate-900">Can’t refresh. This may be out of date.</p>}

        {nextFeedAt && (
          <section className="mb-3 overflow-hidden rounded-2xl bg-white dark:bg-slate-800">
            <h2 className="inline-block rounded-br-2xl bg-lime-400 px-4 py-2 text-sm font-bold text-slate-900">Next feed</h2>
            <div className="px-4 pb-4 pt-2">
              <p className="text-lg font-bold">{nextFeedAt > now ? `In ${span(nextFeedAt - now)}` : 'Due now'}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">Predicted near <strong>{clock(nextFeedAt)}</strong></p>
            </div>
          </section>
        )}

        <main className="space-y-3">
          <ActivityCard icon="🌙" label="Sleep" color="bg-cyan-400" {...card('sleep')}
            onClick={() => open(openSleep ? 'wake' : 'sleep')}
            action={openSleep && { label: 'Woke up now', busy, onClick: () => save({ kind: 'wake', at: new Date().toISOString() }) }} />
          <div className="grid grid-cols-2 gap-3">
            <ActivityCard icon="🤱" label="Nursing" color="bg-orange-400" {...card('latch')} />
            <ActivityCard icon="🍼" label="Bottle" color="bg-orange-400" {...card('bottle')} />
          </div>
          <ActivityCard icon="🧷" label="Nappy" color="bg-amber-300" {...card('diaper')} />
          {data.pro && <ActivityCard icon="🥛" label="Pumping" color="bg-violet-400" {...card('pump')} />}
        </main>
        {error && !modal && <p role="alert" className="mt-3 text-center font-semibold text-red-700 dark:text-red-300">{error}</p>}
      </div>

      <nav className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-700 dark:bg-slate-800">
        <div className="mx-auto flex max-w-lg text-center text-sm font-semibold">
          <span aria-current="page" className="flex-1 py-3 text-cyan-700 dark:text-cyan-300">🏠 Home</span>
          <Link href="/dashboard/analytics" className="flex-1 py-3 text-slate-600 dark:text-slate-300">📊 Reports</Link>
        </div>
      </nav>

      {modal && <LogModal kind={modal} busy={busy} error={error} onClose={close} onSave={save} />}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 text-center">
        {toast && <span className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">{toast}</span>}
      </div>
    </div>
  );
}
