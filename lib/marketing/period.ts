import type { Period } from '../types';

/**
 * The reporting periods. Most have a matching earlier window so headline
 * numbers can be compared with "last time"; "since launch" is a running
 * total with nothing before it to compare with.
 * Days are UK calendar days (Europe/London); data sources query UTC days,
 * which only differ around midnight in summer time.
 */
export type MarketingPeriodKey = 'since_launch' | 'last_week' | '30d' | 'this_month' | 'last_month' | 'custom';

/** Running totals since launch are the default. */
export const DEFAULT_PERIOD: MarketingPeriodKey = 'since_launch';

/** The launch date for "Since launch". Set NEXT_PUBLIC_MARKETING_LAUNCH_DATE to change it. */
export const LAUNCH_DATE = /^\d{4}-\d{2}-\d{2}$/.test(process.env.NEXT_PUBLIC_MARKETING_LAUNCH_DATE ?? '')
  ? (process.env.NEXT_PUBLIC_MARKETING_LAUNCH_DATE as string)
  : '2026-11-07';

/** Earliest date a custom range may start. */
export const EARLIEST_DATE = '2020-01-01';

export const PERIOD_OPTIONS: { key: MarketingPeriodKey; label: string }[] = [
  { key: 'since_launch', label: 'Since launch' },
  { key: 'last_week', label: 'Last week' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'this_month', label: 'This month so far' },
  { key: 'last_month', label: 'Last month' },
  { key: 'custom', label: 'Choose dates…' },
];

export interface CustomRange {
  from: string;
  to: string;
}

export interface MarketingPeriod {
  key: MarketingPeriodKey;
  /** e.g. "October 2026", "November so far", "Last 30 days" */
  label: string;
  /** Used in comparisons: "October 2026", "the same days in October", "the 30 days before" */
  compareLabel: string;
  /** Exact dates, e.g. "1–31 October 2026" */
  rangeText: string;
  compareRangeText: string;
  /** True when the current window is still running (e.g. this month so far). */
  partial: boolean;
  /** False for "since launch": there is no earlier period to compare with. */
  comparable: boolean;
  /** Set for "custom", so the dates can go back into the address. */
  range?: CustomRange;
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
  return PERIOD_OPTIONS.some((o) => o.key === raw) ? (raw as MarketingPeriodKey) : DEFAULT_PERIOD;
}

function isRealDate(d: string | null | undefined): d is string {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
}

/** A valid custom range, with the end no later than today, or null. */
export function parseCustomRange(
  from: string | null | undefined,
  to: string | null | undefined,
  now: number = Date.now()
): CustomRange | null {
  if (!isRealDate(from) || !isRealDate(to)) return null;
  const today = iso(londonToday(now));
  const end = to > today ? today : to;
  if (from > end || from < EARLIEST_DATE) return null;
  return { from, to: end };
}

function build(
  key: MarketingPeriodKey,
  label: string,
  compareLabel: string,
  current: Period,
  previous: Period,
  partial: boolean,
  comparable = true
): MarketingPeriod {
  return {
    key,
    label,
    compareLabel,
    rangeText: formatRange(current),
    compareRangeText: formatRange(previous),
    partial,
    comparable,
    current,
    previous,
  };
}

const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** The same number of days immediately before a window. */
function windowBefore(p: Period): Period {
  const days = Math.round((ms(p.end) - ms(p.start)) / DAY_MS) + 1;
  return { start: iso(ms(p.start) - days * DAY_MS), end: iso(ms(p.start) - DAY_MS) };
}

export function getMarketingPeriod(
  key: MarketingPeriodKey,
  now: number = Date.now(),
  custom: CustomRange | null = null
): MarketingPeriod {
  const todayMs = londonToday(now);
  const today = new Date(todayMs);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();

  if (key === 'since_launch') {
    const start = LAUNCH_DATE > iso(todayMs) ? iso(todayMs) : LAUNCH_DATE;
    const current = { start, end: iso(todayMs) };
    // The window before launch is only there so queries have a range; it is never compared.
    return build(key, 'Since launch', 'before launch', current, windowBefore(current), true, false);
  }

  if (key === 'last_week') {
    // Monday to Sunday of the previous full week.
    const daysSinceMonday = (today.getUTCDay() + 6) % 7;
    const thisMonday = todayMs - daysSinceMonday * DAY_MS;
    const current = { start: iso(thisMonday - 7 * DAY_MS), end: iso(thisMonday - DAY_MS) };
    return build(key, 'Last week', 'the week before', current, windowBefore(current), false);
  }

  if (key === 'custom') {
    const range = custom ? parseCustomRange(custom.from, custom.to, now) : null;
    if (!range) return getMarketingPeriod(DEFAULT_PERIOD, now);
    const current = { start: range.from, end: range.to };
    const days = Math.round((ms(range.to) - ms(range.from)) / DAY_MS) + 1;
    return {
      ...build(
        key,
        'Chosen dates',
        days === 1 ? 'the day before' : `the ${days} days before`,
        current,
        windowBefore(current),
        range.to === iso(todayMs)
      ),
      range,
    };
  }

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

/**
 * For periods with nothing to compare with: drops every "previous" figure so
 * pages show running totals rather than "no earlier numbers" on each card.
 */
export function withoutComparison<T>(x: T): T {
  if (Array.isArray(x)) return x.map(withoutComparison) as T;
  if (x === null || typeof x !== 'object') return x;
  const o = x as Record<string, unknown>;
  if ('value' in o && 'previous' in o && 'change' in o) return { ...o, previous: null, change: null } as T;
  return Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k, k === 'previousRate' ? null : withoutComparison(v)])
  ) as T;
}
