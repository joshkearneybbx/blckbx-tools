'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { oldSiteComparisonOn } from '@/lib/marketing/launch';
import type { EmailSendDay } from '@/lib/marketing/emailSends';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  DEFAULT_PERIOD,
  getMarketingPeriod,
  parseCustomRange,
  parsePeriodKey,
  type CustomRange,
  type MarketingPeriod,
  type MarketingPeriodKey,
} from '@/lib/marketing/period';
import { withBase } from '@/lib/basePath';

const STORAGE_KEY = 'blckbx_marketing_period';

export interface PeriodChoice {
  key: MarketingPeriodKey;
  range: CustomRange | null;
}

function readSaved(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage unavailable (private mode): the URL still carries it
  }
}

/** Saved as JSON ({key, range}); older saves are just the key. */
function parseSaved(raw: string | null | undefined): PeriodChoice | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as { key?: string; range?: CustomRange | null };
    const key = parsePeriodKey(o.key);
    if (key !== o.key) return null;
    const range = key === 'custom' && o.range ? parseCustomRange(o.range.from, o.range.to) : null;
    if (key === 'custom' && !range) return null;
    return { key, range };
  } catch {
    const key = parsePeriodKey(raw);
    return key === raw && key !== 'custom' ? { key, range: null } : null;
  }
}

function choiceFromUrl(params: URLSearchParams): PeriodChoice | null {
  const raw = params.get('period');
  if (!raw) return null;
  const key = parsePeriodKey(raw);
  if (key !== 'custom') return { key, range: null };
  const range = parseCustomRange(params.get('from'), params.get('to'));
  return range ? { key, range } : { key: DEFAULT_PERIOD, range: null };
}

function withChoice(params: URLSearchParams, c: PeriodChoice): URLSearchParams {
  const next = new URLSearchParams(params.toString());
  next.set('period', c.key);
  if (c.key === 'custom' && c.range) {
    next.set('from', c.range.from);
    next.set('to', c.range.to);
  } else {
    next.delete('from');
    next.delete('to');
  }
  return next;
}

/** "period=custom&from=…&to=…" for API calls. */
export function periodQuery(c: PeriodChoice): string {
  return withChoice(new URLSearchParams(), c).toString();
}

const noSubscription = () => () => {};

/**
 * The reporting period, shared by the analytics pages. The URL wins (so a
 * link opens the same view); otherwise the last choice on this browser.
 * `ready` stays false until the saved choice has been read, so panels do
 * not load the default period first and then reload.
 */
export function usePeriod(opts: {
  /** A period that makes no sense on this page (e.g. BlckBook's launch on blog figures), and what to show instead. Not saved. */
  replace?: { key: MarketingPeriodKey; with: MarketingPeriodKey };
} = {}): {
  period: MarketingPeriod;
  choice: PeriodChoice;
  setPeriod: (key: MarketingPeriodKey, range?: CustomRange | null) => void;
  ready: boolean;
  /** Query string for /api/marketing calls. */
  query: string;
} {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fromUrl = choiceFromUrl(new URLSearchParams(params.toString()));
  // undefined while hydrating: the browser's saved choice isn't known yet.
  const savedRaw = useSyncExternalStore(noSubscription, readSaved, () => undefined);
  const saved = parseSaved(savedRaw);
  const chosen: PeriodChoice = fromUrl ?? saved ?? { key: DEFAULT_PERIOD, range: null };
  const choice: PeriodChoice = opts.replace && chosen.key === opts.replace.key ? { key: opts.replace.with, range: null } : chosen;
  // "Today" is fixed when the page opens, so dates don't shift between renders.
  const [now] = useState(() => Date.now());

  const setPeriod = useCallback(
    (key: MarketingPeriodKey, range: CustomRange | null = null) => {
      const c: PeriodChoice = { key, range: key === 'custom' ? range : null };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
      } catch {
        /* see readSaved */
      }
      router.replace(`${pathname}?${withChoice(new URLSearchParams(params.toString()), c)}`, { scroll: false });
    },
    [params, pathname, router]
  );

  // Put a restored choice in the address bar so the URL matches the view.
  const savedKey = saved ? JSON.stringify(saved) : null;
  const hasUrlChoice = Boolean(fromUrl);
  useEffect(() => {
    if (hasUrlChoice || !savedKey) return;
    const c = JSON.parse(savedKey) as PeriodChoice;
    if (c.key === DEFAULT_PERIOD) return;
    router.replace(`${pathname}?${withChoice(new URLSearchParams(params.toString()), c)}`, { scroll: false });
  }, [hasUrlChoice, savedKey, params, pathname, router]);

  return {
    period: getMarketingPeriod(choice.key, now, choice.range),
    choice,
    setPeriod,
    ready: hasUrlChoice || savedRaw !== undefined,
    query: periodQuery(choice),
  };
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
  return useJson<T>(path ? `/api/marketing/${path}` : null);
}

/** Any same-origin JSON request for one panel, with the same loading and retry behaviour. */
export function useJson<T>(url: string | null): Loaded<T> {
  const [nonce, setNonce] = useState(0);
  const key = url;
  const [result, setResult] = useState<{ key: string | null; nonce: number; data?: T; error?: string }>({ key: null, nonce: -1 });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    fetch(withBase(key), { cache: 'no-store' })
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
    // While \"Try again\" or a refresh reloads the same request, the last figures stay available.
    data: result.key === key ? result.data : undefined,
    error: current ? result.error : undefined,
    loading: !current,
    retry: useCallback(() => setNonce((n) => n + 1), []),
  };
}

/** Whether old-website comparisons are switched on (by hand, in lib/marketing/launch.ts). */
export function useOldSiteComparison(): boolean {
  return oldSiteComparisonOn();
}

/** Days real Brevo emails were sent. One request per page, shared by every chart on it. */
let sendsRequest: { at: number; value: Promise<EmailSendDay[]> } | null = null;

export function useEmailSends(): EmailSendDay[] {
  const [sends, setSends] = useState<EmailSendDay[]>([]);
  useEffect(() => {
    if (!sendsRequest || Date.now() - sendsRequest.at > 5 * 60_000) {
      sendsRequest = {
        at: Date.now(),
        value: fetch(withBase('/api/marketing/email/sends'), { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : { sends: [] }))
          .then((d: { sends?: EmailSendDay[] }) => d.sends ?? [])
          .catch(() => []),
      };
    }
    let live = true;
    void sendsRequest.value.then((s) => live && setSends(s));
    return () => {
      live = false;
    };
  }, []);
  return sends;
}
