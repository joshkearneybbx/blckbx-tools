'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { DEFAULT_PERIOD, parsePeriodKey, type MarketingPeriodKey } from '@/lib/marketing/period';

const STORAGE_KEY = 'blckbx_marketing_period';

function readSaved(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage unavailable (private mode): the URL still carries it
  }
}

const noSubscription = () => () => {};

/**
 * The reporting period, shared by the analytics pages. The URL wins (so a
 * link opens the same view); otherwise the last choice on this browser.
 * `ready` stays false until the saved choice has been read, so panels do
 * not load the default period first and then reload.
 */
export function usePeriod(): { period: MarketingPeriodKey; setPeriod: (p: MarketingPeriodKey) => void; ready: boolean } {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fromUrl = params.get('period');
  // undefined while hydrating: the browser's saved choice isn't known yet.
  const saved = useSyncExternalStore(noSubscription, readSaved, () => undefined);
  const savedKey = saved && parsePeriodKey(saved) === saved ? (saved as MarketingPeriodKey) : null;
  const period = fromUrl ? parsePeriodKey(fromUrl) : savedKey ?? DEFAULT_PERIOD;

  const setPeriod = useCallback(
    (p: MarketingPeriodKey) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, p);
      } catch {
        /* see readSaved */
      }
      const next = new URLSearchParams(params.toString());
      next.set('period', p);
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [params, pathname, router]
  );

  // Put a restored choice in the address bar so the URL matches the view.
  useEffect(() => {
    if (!fromUrl && savedKey && savedKey !== DEFAULT_PERIOD) {
      const next = new URLSearchParams(params.toString());
      next.set('period', savedKey);
      router.replace(`${pathname}?${next}`, { scroll: false });
    }
  }, [fromUrl, savedKey, params, pathname, router]);

  return { period, setPeriod, ready: Boolean(fromUrl) || saved !== undefined };
}

export interface Loaded<T> {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  retry: () => void;
}

/**
 * One marketing API request for one panel. Failures stay in that panel, and
 * Try again repeats only this request. Pass null to wait.
 */
export function useMarketing<T>(path: string | null): Loaded<T> {
  const [nonce, setNonce] = useState(0);
  const key = path ? `/api/marketing/${path}` : null;
  const [result, setResult] = useState<{ key: string | null; nonce: number; data?: T; error?: string }>({ key: null, nonce: -1 });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    fetch(key, { cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? `Something went wrong (${res.status}).`);
        return body as T;
      })
      .then((data) => !cancelled && setResult({ key, nonce, data }))
      .catch((err: Error) => !cancelled && setResult({ key, nonce, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [key, nonce]);

  const current = result.key === key && result.nonce === nonce;
  return {
    data: current ? result.data : undefined,
    error: current ? result.error : undefined,
    loading: !current,
    retry: useCallback(() => setNonce((n) => n + 1), []),
  };
}
