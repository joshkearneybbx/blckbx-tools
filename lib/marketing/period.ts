import type { Period } from '../types';

/**
 * The three time choices the Marketing section offers. Each has a matching
 * earlier window so every number can say "up/down on last time".
 */
export type MarketingPeriodKey = '30d' | 'this_month' | 'last_month';

export interface MarketingPeriod {
  key: MarketingPeriodKey;
  /** e.g. "Last 30 days", "November so far", "October 2026" */
  label: string;
  /** e.g. "the 30 days before", "the same days in October", "September 2026" */
  compareLabel: string;
  current: Period;
  previous: Period;
}

const DAY_MS = 86_400_000;
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function monthStart(year: number, month: number): number {
  return Date.UTC(year, month, 1);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function parsePeriodKey(raw: string | null | undefined): MarketingPeriodKey {
  return raw === 'this_month' || raw === 'last_month' ? raw : '30d';
}

/** All dates are UTC calendar days, inclusive at both ends. */
export function getMarketingPeriod(key: MarketingPeriodKey, now: number = Date.now()): MarketingPeriod {
  const today = new Date(now);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();

  if (key === 'this_month') {
    const start = monthStart(y, m);
    const dayOfMonth = today.getUTCDate();
    const prevY = m === 0 ? y - 1 : y;
    const prevM = m === 0 ? 11 : m - 1;
    // Same number of days into the previous month, capped at its length.
    const prevDays = Math.min(dayOfMonth, daysInMonth(prevY, prevM));
    const prevStart = monthStart(prevY, prevM);
    return {
      key,
      label: `${MONTHS[m]} so far`,
      compareLabel: `the same days in ${MONTHS[prevM]}`,
      current: { start: iso(start), end: iso(now) },
      previous: { start: iso(prevStart), end: iso(prevStart + (prevDays - 1) * DAY_MS) },
    };
  }

  if (key === 'last_month') {
    const lastY = m === 0 ? y - 1 : y;
    const lastM = m === 0 ? 11 : m - 1;
    const beforeY = lastM === 0 ? lastY - 1 : lastY;
    const beforeM = lastM === 0 ? 11 : lastM - 1;
    return {
      key,
      label: `${MONTHS[lastM]} ${lastY}`,
      compareLabel: `${MONTHS[beforeM]} ${beforeY}`,
      current: {
        start: iso(monthStart(lastY, lastM)),
        end: iso(monthStart(lastY, lastM) + (daysInMonth(lastY, lastM) - 1) * DAY_MS),
      },
      previous: {
        start: iso(monthStart(beforeY, beforeM)),
        end: iso(monthStart(beforeY, beforeM) + (daysInMonth(beforeY, beforeM) - 1) * DAY_MS),
      },
    };
  }

  return {
    key: '30d',
    label: 'Last 30 days',
    compareLabel: 'the 30 days before',
    current: { start: iso(now - 29 * DAY_MS), end: iso(now) },
    previous: { start: iso(now - 59 * DAY_MS), end: iso(now - 30 * DAY_MS) },
  };
}

/** A number with its comparison, ready for a plain-English card. */
export interface Compared {
  value: number | null;
  previous: number | null;
  /** Fractional change (0.12 = +12%), or null when there is nothing to compare. */
  change: number | null;
}

export function compared(value: number | null, previous: number | null): Compared {
  const change =
    value === null || previous === null || previous === 0 ? null : (value - previous) / previous;
  return { value, previous, change };
}
