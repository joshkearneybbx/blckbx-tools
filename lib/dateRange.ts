import type { Period, RangeInput, RangeParam, RangeWindows } from './types';

const DAY_MS = 86_400_000;

export function parseRange(raw: string | null | undefined): RangeParam {
  const n = Number(raw);
  if (n === 7 || n === 28 || n === 90) return n;
  return 28;
}

function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function windowEndingAt(endMs: number, days: number): { current: Period; previous: Period } {
  const current: Period = { start: isoDate(endMs - (days - 1) * DAY_MS), end: isoDate(endMs) };
  const previous: Period = {
    start: isoDate(endMs - (2 * days - 1) * DAY_MS),
    end: isoDate(endMs - days * DAY_MS),
  };
  return { current, previous };
}

/**
 * All dates are UTC on the server; display converts to Europe/London.
 * GSC lags ~2 days, so its windows end two days ago.
 */
export function getRanges(range: RangeInput, now: number = Date.now()): RangeWindows {
  if (typeof range === 'object') return range;
  return {
    days: range,
    posthog: windowEndingAt(now, range),
    gsc: windowEndingAt(now - 2 * DAY_MS, range),
  };
}

/** SQL start time of a window: its exact start when set, otherwise midnight on its first day. */
export function startOf(p: Period): string {
  return p.from ?? `${p.start} 00:00:00`;
}

/** Days covered and whether to compare, for a panel's range label. */
export function rangeInfo(range: RangeInput, source: 'posthog' | 'gsc' = 'posthog'): { days: number; compare: boolean } {
  if (typeof range !== 'object') return { days: range, compare: true };
  return { days: range.days, compare: (source === 'gsc' ? range.compareGsc : range.compare) !== false };
}

export function gscLagNote(): string {
  return 'Search Console data lags about two days, so this panel ends two days ago.';
}

/** Display helper: an ISO date (UTC) rendered in Europe/London. */
export function formatDateLondon(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  const d = iso.length === 10 ? new Date(`${iso}T00:00:00Z`) : new Date(iso);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    day: 'numeric',
    month: 'short',
    ...(opts ?? {}),
  }).format(d);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-GB').format(Math.round(n));
}

export function formatPct(x: number, digits = 1): string {
  return `${(x * 100).toFixed(digits)}%`;
}

/** Change of current vs previous, as a fraction (null when previous is 0). */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return (current - previous) / previous;
}
