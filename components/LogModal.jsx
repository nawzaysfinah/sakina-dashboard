'use client';

import { useEffect, useState } from 'react';
import { fromSgtInput, toSgtInput } from '../lib/time';

const TITLES = { sleep: 'Sleep', wake: 'Wake up', latch: 'Nursing', bottle: 'Bottle', diaper: 'Nappy', pump: 'Pumping', tummy: 'Tummy time', tummy_end: 'How long was it?' };
const PRESETS = { latch: [5, 10, 15, 20, 30], bottle: [30, 60, 90, 120, 150], pump: [30, 60, 90, 120, 150], tummy: [3, 5, 10, 15, 20], tummy_end: [3, 5, 10, 15, 20] };
const MINUTE_KINDS = ['latch', 'tummy', 'tummy_end'];

const INPUT = 'w-full rounded-xl border border-line bg-page px-3 py-3 text-base text-ink placeholder:text-soft';
const LABEL = 'mb-2 block text-sm font-semibold text-soft';

function Choices({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label}>
      <span className={LABEL}>{label}</span>
      <div className="flex gap-2">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
            className={`min-h-[3rem] flex-1 rounded-xl border-2 px-1 text-sm font-semibold ${value === v
              ? 'border-brand bg-brand text-on-brand'
              : 'border-line text-ink'}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

// `initial` pre-fills times, e.g. { at, endAt } when correcting a sleep guess.
export default function LogModal({ kind, busy, error, onClose, onSave, initial }) {
  const [customTime, setCustomTime] = useState(!!initial);
  const [time, setTime]     = useState(() => toSgtInput(initial?.at ?? Date.now()));
  const [wakeTime, setWake] = useState(() => (initial?.endAt ? toSgtInput(initial.endAt) : ''));
  const [milk, setMilk]     = useState('formula');
  const [side, setSide]     = useState('');
  const [nappy, setNappy]   = useState('wet');
  const [amount, setAmount] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function submit(e) {
    e.preventDefault();
    if (kind === 'tummy_end') return onSave({ kind, at: new Date().toISOString(), minutes: amount });
    if (kind === 'tummy') {
      // No length: start the timer now. A length: a session that's finished.
      const minutes = Number(amount);
      if (!minutes && customTime) { setLocalError('Choose how long it lasted'); return; }
      if (!minutes) return onSave({ kind, at: new Date().toISOString() });
      const start = customTime && time ? fromSgtInput(time).getTime() : Date.now() - minutes * 60000;
      return onSave({ kind, at: new Date(start).toISOString(), endAt: new Date(start + minutes * 60000).toISOString() });
    }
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

  const unit = MINUTE_KINDS.includes(kind) ? 'min' : 'ml';
  const startsTimer = kind === 'tummy' && !customTime && !Number(amount);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={`Log ${TITLES[kind]}`}
        className="relative max-h-[92vh] w-full max-w-md space-y-5 overflow-y-auto rounded-t-3xl bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-ink sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{TITLES[kind]}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-11 w-11 text-2xl text-soft">×</button>
        </div>

        {kind === 'tummy_end' && <p className="text-soft">The timer is still running. Tap how long the tummy time really lasted.</p>}

        {kind !== 'tummy_end' && (
          <Choices label="When" value={customTime ? 'custom' : 'now'} onChange={v => setCustomTime(v === 'custom')}
            options={kind === 'tummy' ? [['now', 'Just now'], ['custom', 'Earlier']] : [['now', 'Now'], ['custom', 'Enter time']]} />
        )}

        {customTime && (
          <label className="block">
            <span className={LABEL}>{kind === 'sleep' ? 'Fell asleep' : kind === 'tummy' ? 'Started at' : 'Time'}</span>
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
          <Choices label="Type" value={nappy} onChange={setNappy} options={[['wet', 'Wet'], ['dirty', 'Dirty'], ['both', 'Both']]} />
        )}

        {PRESETS[kind] && (
          <div className="space-y-2">
            <Choices label={kind === 'tummy' ? (customTime ? 'How long (min)' : 'How long (min). Leave empty to start a timer') : `${MINUTE_KINDS.includes(kind) ? 'Duration' : 'Amount'} (${unit}${kind === 'tummy_end' ? '' : ', optional'})`}
              value={amount} onChange={v => { setLocalError(''); setAmount(v === amount ? '' : v); }}
              options={PRESETS[kind].map(n => [String(n), String(n)])} />
            <input type="number" inputMode="numeric" min="1" aria-label={`Other ${unit}`} placeholder={`Other ${unit}`}
              value={amount} onChange={e => { setLocalError(''); setAmount(e.target.value); }} className={INPUT} />
          </div>
        )}

        {(localError || error) && <p role="alert" className="text-sm font-semibold text-danger">{localError || error}</p>}

        <button type="submit" disabled={busy || (kind === 'tummy_end' && !Number(amount))}
          className="w-full rounded-2xl bg-brand py-4 text-lg font-bold text-on-brand disabled:opacity-60">
          {busy ? 'Saving…' : startsTimer ? 'Start timer' : 'Save'}
        </button>
      </form>
    </div>
  );
}
