import type { Period } from '../types';

/**
 * The three reporting periods. Each has a matching earlier window so every
 * headline number can be compared with "last time".
 * Days are UK calendar days (Europe/London); data sources query UTC days,
 * which only differ around midnight in summer time.
 */
export type MarketingPeriodKey = '30d' | 'this_month' | 'last_month';

/** Last month is the default: staff review a completed month. */
export const DEFAULT_PERIOD: MarketingPeriodKey = 'last_month';

export const PERIOD_OPTIONS: { key: MarketingPeriodKey; label: string }[] = [
  { key: 'last_month', label: 'Last month' },
  { key: 'this_month', label: 'This month so far' },
  { key: '30d', label: 'Last 30 days' },
];

export interface MarketingPeriod {
  key: MarketingPeriodKey;
  /** e.g. "October 2026", "November so far", "Last 30 days" */
  label: string;
  /** Used in comparisons: "October 2026", "the same days in October", "the 30 days before" */
  compareLabel: string;
  /** Exact dates, e.g. "1–31 October 2026" */
  rangeText: string;
  compareRangeText: string;
  /** True when the current window is still running (this month so far). */
  partial: boolean;
  current: Period;
  previous: Period;
}

const DAY_MS = 86_400_000;
export const MONTHS = [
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

/** Today's date in the UK, as a UTC-midnight timestamp. */
export function londonToday(now: number = Date.now()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'));
}

/** "1–31 October 2026", "26 October – 24 November 2026", "1 December 2026 – 3 January 2027" */
export function formatRange(p: Period): string {
  const [sy, sm, sd] = p.start.split('-').map(Number);
  const [ey, em, ed] = p.end.split('-').map(Number);
  if (sy === ey && sm === em) {
    return sd === ed ? `${sd} ${MONTHS[sm - 1]} ${sy}` : `${sd}–${ed} ${MONTHS[sm - 1]} ${sy}`;
  }
  if (sy === ey) return `${sd} ${MONTHS[sm - 1]} – ${ed} ${MONTHS[em - 1]} ${ey}`;
  return `${sd} ${MONTHS[sm - 1]} ${sy} – ${ed} ${MONTHS[em - 1]} ${ey}`;
}

export function parsePeriodKey(raw: string | null | undefined): MarketingPeriodKey {
  return raw === 'this_month' || raw === 'last_month' || raw === '30d' ? raw : DEFAULT_PERIOD;
}

function build(
  key: MarketingPeriodKey,
  label: string,
  compareLabel: string,
  current: Period,
  previous: Period,
  partial: boolean
): MarketingPeriod {
  return {
    key,
    label,
    compareLabel,
    rangeText: formatRange(current),
    compareRangeText: formatRange(previous),
    partial,
    current,
    previous,
  };
}

export function getMarketingPeriod(key: MarketingPeriodKey, now: number = Date.now()): MarketingPeriod {
  const todayMs = londonToday(now);
  const today = new Date(todayMs);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();

  if (key === 'this_month') {
    const dayOfMonth = today.getUTCDate();
    const prevY = m === 0 ? y - 1 : y;
    const prevM = m === 0 ? 11 : m - 1;
    // Same number of days into the previous month, capped at its length,
    // so an unfinished month is never compared with a full one.
    const prevDays = Math.min(dayOfMonth, daysInMonth(prevY, prevM));
    const prevStart = monthStart(prevY, prevM);
    return build(
      key,
      `${MONTHS[m]} so far`,
      `the same days in ${MONTHS[prevM]}`,
      { start: iso(monthStart(y, m)), end: iso(todayMs) },
      { start: iso(prevStart), end: iso(prevStart + (prevDays - 1) * DAY_MS) },
      true
    );
  }

  if (key === 'last_month') {
    const lastY = m === 0 ? y - 1 : y;
    const lastM = m === 0 ? 11 : m - 1;
    const beforeY = lastM === 0 ? lastY - 1 : lastY;
    const beforeM = lastM === 0 ? 11 : lastM - 1;
    return build(
      key,
      `${MONTHS[lastM]} ${lastY}`,
      MONTHS[beforeM] + (beforeY === lastY ? '' : ` ${beforeY}`),
      {
        start: iso(monthStart(lastY, lastM)),
        end: iso(monthStart(lastY, lastM) + (daysInMonth(lastY, lastM) - 1) * DAY_MS),
      },
      {
        start: iso(monthStart(beforeY, beforeM)),
        end: iso(monthStart(beforeY, beforeM) + (daysInMonth(beforeY, beforeM) - 1) * DAY_MS),
      },
      false
    );
  }

  return build(
    '30d',
    'Last 30 days',
    'the 30 days before',
    { start: iso(todayMs - 29 * DAY_MS), end: iso(todayMs) },
    { start: iso(todayMs - 59 * DAY_MS), end: iso(todayMs - 30 * DAY_MS) },
    true
  );
}

/** A number with its comparison. Missing values stay null, never 0. */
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

/** Calendar months for trend charts: the last `count` completed months plus the current one. */
export interface TrendMonth {
  /** "2026-10" */
  key: string;
  /** "Oct" */
  short: string;
  /** "October 2026" */
  label: string;
  start: string;
  end: string;
  complete: boolean;
}

export function trendMonths(count = 6, now: number = Date.now()): TrendMonth[] {
  const today = new Date(londonToday(now));
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const out: TrendMonth[] = [];
  for (let i = count; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - i, 1));
    const my = d.getUTCFullYear();
    const mm = d.getUTCMonth();
    out.push({
      key: `${my}-${String(mm + 1).padStart(2, '0')}`,
      short: MONTHS[mm].slice(0, 3),
      label: `${MONTHS[mm]} ${my}`,
      start: iso(d.getTime()),
      end: i === 0 ? iso(today.getTime()) : iso(d.getTime() + (daysInMonth(my, mm) - 1) * DAY_MS),
      complete: i !== 0,
    });
  }
  return out;
}
