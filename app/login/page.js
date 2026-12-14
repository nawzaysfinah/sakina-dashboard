'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Login() {
  const [pw, setPw]     = useState('');
  const [err, setErr]   = useState('');
  const [busy, setBusy] = useState(false);
  const router          = useRouter();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const res = await fetch('/api/auth', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ password: pw }),
    });
    if (res.ok) {
      router.push('/dashboard');
    } else {
      setErr('Wrong password');
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <img src="/icon-180.png" alt="" width="72" height="72" className="mx-auto mb-4 rounded-2xl" />
          <h1 className="font-title text-3xl text-ink">Sakina</h1>
          <p className="mt-1 text-soft">Sleep, feeds and nappies</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <input
            type="password"
            placeholder="Password"
            value={pw}
            onChange={e => setPw(e.target.value)}
            autoFocus
            className="w-full px-4 py-3 rounded-xl border border-line bg-surface text-base text-ink placeholder:text-soft"
          />
          {err && <p className="text-sm font-semibold text-danger">{err}</p>}
          <button
            type="submit"
            disabled={busy || !pw}
            className="w-full py-3 rounded-xl bg-brand text-base font-bold text-on-brand disabled:opacity-50"
          >
            {busy ? 'Checking…' : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}
