'use client';

import { useEffect, useState } from 'react';
import { fromSgtInput, toSgtInput } from '../lib/time';

const TITLES = { sleep: 'Sleep', wake: 'Wake up', latch: 'Nursing', bottle: 'Bottle', diaper: 'Nappy', pump: 'Pumping' };
const PRESETS = { latch: [5, 10, 15, 20, 30], bottle: [30, 60, 90, 120, 150], pump: [30, 60, 90, 120, 150] };

const INPUT = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';
const LABEL = 'mb-2 block text-sm font-semibold text-slate-600 dark:text-slate-300';

function Choices({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label}>
      <span className={LABEL}>{label}</span>
      <div className="flex gap-2">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
            className={`min-h-[3rem] flex-1 rounded-xl border-2 px-1 text-sm font-semibold ${value === v
              ? 'border-cyan-500 bg-cyan-100 text-cyan-900'
              : 'border-slate-200 text-slate-700 dark:border-slate-600 dark:text-slate-200'}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function LogModal({ kind, busy, error, onClose, onSave }) {
  const [customTime, setCustomTime] = useState(false);
  const [time, setTime]     = useState(() => toSgtInput(Date.now()));
  const [wakeTime, setWake] = useState('');
  const [milk, setMilk]     = useState('formula');
  const [side, setSide]     = useState('');
  const [nappy, setNappy]   = useState('wet');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function submit(e) {
    e.preventDefault();
    const body = {
      kind: kind === 'latch' || kind === 'bottle' ? 'feed' : kind,
      at: (customTime && time ? fromSgtInput(time) : new Date()).toISOString(),
    };
    if (kind === 'latch')  body.detail = { type: 'latch', side, duration_min: amount };
    if (kind === 'bottle') body.detail = { type: milk, amount_ml: amount };
    if (kind === 'pump')   body.detail = { total_ml: amount };
    if (kind === 'diaper') body.detail = { wet: nappy !== 'dirty', dirty: nappy !== 'wet' };
    if (kind === 'sleep' && customTime && wakeTime) body.endAt = fromSgtInput(wakeTime).toISOString();
    onSave(body);
  }

  const unit = kind === 'latch' ? 'min' : 'ml';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={`Log ${TITLES[kind]}`}
        className="relative max-h-[92vh] w-full max-w-md space-y-5 overflow-y-auto rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-slate-900 dark:bg-slate-800 dark:text-slate-100 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{TITLES[kind]}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-11 w-11 text-2xl text-slate-500 dark:text-slate-300">×</button>
        </div>

        <Choices label="When" value={customTime ? 'custom' : 'now'} onChange={v => setCustomTime(v === 'custom')}
          options={[['now', 'Now'], ['custom', 'Enter time']]} />

        {customTime && (
          <label className="block">
            <span className={LABEL}>{kind === 'sleep' ? 'Fell asleep' : 'Time'}</span>
            <input type="datetime-local" required value={time} onChange={e => setTime(e.target.value)} className={INPUT} />
          </label>
        )}
        {customTime && kind === 'sleep' && (
          <label className="block">
            <span className={LABEL}>Woke up (leave empty if still asleep)</span>
            <input type="datetime-local" value={wakeTime} onChange={e => setWake(e.target.value)} className={INPUT} />
          </label>
        )}

        {kind === 'bottle' && (
          <Choices label="Milk" value={milk} onChange={setMilk} options={[['formula', 'Formula'], ['breast', 'Breast milk']]} />
        )}
        {kind === 'latch' && (
          <Choices label="Side" value={side} onChange={setSide} options={[['left', 'Left'], ['right', 'Right'], ['both', 'Both']]} />
        )}
        {kind === 'diaper' && (
          <Choices label="Type" value={nappy} onChange={setNappy} options={[['wet', '💧 Wet'], ['dirty', '💩 Dirty'], ['both', 'Both']]} />
        )}

        {PRESETS[kind] && (
          <div className="space-y-2">
            <Choices label={`${kind === 'latch' ? 'Duration' : 'Amount'} (${unit}, optional)`} value={amount} onChange={setAmount}
              options={PRESETS[kind].map(n => [String(n), String(n)])} />
            <input type="number" inputMode="numeric" min="1" aria-label={`Other ${unit}`} placeholder={`Other ${unit}`}
              value={amount} onChange={e => setAmount(e.target.value)} className={INPUT} />
          </div>
        )}

        {error && <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>}

        <button type="submit" disabled={busy}
          className="w-full rounded-2xl bg-cyan-400 py-4 text-lg font-bold text-slate-900 disabled:opacity-60">
          {busy ? 'Saving…' : 'Save'}
        </button>
      </form>
    </div>
  );
}
