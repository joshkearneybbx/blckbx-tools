'use client';

import { useCallback, useEffect, useState } from 'react';
import { withBase } from '@/lib/basePath';

export interface PanelState<T> {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  retry: () => void;
}

/** Each panel loads independently; a failure is contained to that panel. */
/** range is a day count (7/28/90) or the shared period's query string ("period=this_month"). */
export function usePanel<T>(path: string, range: number | string, channel?: string | null): PanelState<T> {
  const [nonce, setNonce] = useState(0);
  const params = new URLSearchParams(typeof range === 'string' ? range : { range: String(range) });
  if (channel) params.set('channel', channel);
  const sep = path.includes('?') ? '&' : '?';
  const key = `${path}${sep}${params}${nonce ? `&n=${nonce}` : ''}`;

  // Result is stored with the key it belongs to; anything else means "loading".
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>({ key: '' });

  useEffect(() => {
    let cancelled = false;
    fetch(withBase(key))
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.detail ?? json.error ?? `Request failed (${res.status})`);
        return json as T;
      })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err: Error) => {
        if (!cancelled) setResult({ key, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const retry = useCallback(() => setNonce((n) => n + 1), []);
  return {
    data: result.key === key ? result.data : undefined,
    error: result.key === key ? result.error : undefined,
    loading: result.key !== key,
    retry,
  };
}
