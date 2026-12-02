'use client';

import { useEffect, useState } from 'react';
import { BASE_PATH, TOOLS_HOME, withBase } from '@/lib/basePath';
import { safeNext } from '@/lib/marketing/session';

/**
 * Turns the BlckBx Tools sign-in (kept in this browser by PocketBase) into the
 * dashboard's session cookie, then returns to the page that was asked for.
 * Not signed in to Tools: off to the Tools login, which comes back here.
 */

/** PocketBase's browser store (pocketbase JS SDK, LocalAuthStore). */
const TOOLS_AUTH_KEY = 'pocketbase_auth';

function toolsToken(): string | null {
  try {
    const raw = window.localStorage.getItem(TOOLS_AUTH_KEY);
    const token = raw ? (JSON.parse(raw) as { token?: unknown }).token : null;
    return typeof token === 'string' && token ? token : null;
  } catch {
    return null;
  }
}

function toolsLogin(next: string) {
  window.location.replace(`/login?redirect=${encodeURIComponent(`${BASE_PATH}${next === '/' ? '' : next}`)}`);
}

type State = { kind: 'working' } | { kind: 'no-access'; message: string } | { kind: 'error'; message: string };

export default function SignInPage() {
  const [state, setState] = useState<State>({ kind: 'working' });

  useEffect(() => {
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));
    const token = toolsToken();
    if (!token) {
      toolsLogin(next);
      return;
    }
    fetch(withBase('/api/session'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        if (res.ok) {
          window.location.replace(withBase(next));
          return;
        }
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401) toolsLogin(next);
        else if (res.status === 403) setState({ kind: 'no-access', message: body.error ?? 'You do not have access to Marketing.' });
        else setState({ kind: 'error', message: body.error ?? `Sign-in check failed (${res.status}).` });
      })
      .catch(() => setState({ kind: 'error', message: 'Could not reach the dashboard. Check your connection and try again.' }));
  }, []);

  return (
    <main className="mx-auto mt-24 max-w-sm px-6">
      <p className="pre-heading">BlckBx Marketing</p>
      {state.kind === 'working' ? (
        <h1 className="heading-1 mt-2" aria-live="polite">
          Signing you in…
        </h1>
      ) : (
        <>
          <h1 className="heading-1 mt-2">{state.kind === 'no-access' ? 'No access yet' : 'Something went wrong'}</h1>
          <p className="body-copy mt-3" role="alert">
            {state.message}
          </p>
          <p className="body-copy mt-6 flex gap-4">
            <a className="underline" href={TOOLS_HOME}>
              Back to BlckBx Tools
            </a>
            {state.kind === 'error' && (
              <button type="button" className="underline" onClick={() => window.location.reload()}>
                Try again
              </button>
            )}
          </p>
        </>
      )}
    </main>
  );
}
