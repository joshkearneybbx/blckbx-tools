'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { withBase } from '@/lib/basePath';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(withBase('/api/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    setBusy(false);
    if (res.ok) {
      router.push('/');
      router.refresh();
    } else {
      setError('Wrong password, please try again.');
    }
  };

  return (
    <div className="mx-auto mt-24 max-w-sm">
      <p className="pre-heading">BlckBx Growth</p>
      <h1 className="heading-1 mt-2">Welcome back</h1>
      <p className="body-copy mt-2">
        This dashboard shows business data. Enter the password.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          className="field w-full"
          placeholder="Password"
          aria-label="Dashboard password"
        />
        {error && <p className="text-sm" style={{ color: 'var(--neg)' }}>{error}</p>}
        <button type="submit" disabled={busy || !password} className="btn-primary w-full justify-center">
          {busy ? 'Checking…' : 'Enter'} <span aria-hidden>→</span>
        </button>
      </form>
    </div>
  );
}
