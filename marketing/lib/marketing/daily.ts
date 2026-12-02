import type { Period } from '../types';

/** One day in a daily chart. null = no data that day (before tracking began), never shown as 0. */
export interface DailyPoint<K extends string> {
  date: string;
  /** "7 Nov" */
  short: string;
  values: Record<K, number | null>;
  /** false for today, which is still running. */
  complete: boolean;
}

const DAY_MS = 86_400_000;

export function daysIn(p: Period): string[] {
  const out: string[] = [];
  const end = Date.parse(`${p.end}T00:00:00Z`);
  for (let t = Date.parse(`${p.start}T00:00:00Z`); t <= end; t += DAY_MS) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export function shortDay(isoDay: string): string {
  const d = new Date(`${isoDay}T12:00:00Z`);
  return `${d.getUTCDate()} ${d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}`;
}

/**
 * Every day in the period, with each metric zero-filled on covered days and
 * null before `dataSince`. `today` marks the unfinished day.
 */
export function buildDailyPoints<K extends string>(
  period: Period,
  keys: readonly K[],
  rows: Map<string, Partial<Record<K, number>>>,
  dataSince: string | null,
  today: string
): DailyPoint<K>[] {
  return daysIn(period).map((date) => {
    const covered = dataSince !== null && date >= dataSince;
    const row: Partial<Record<K, number>> = rows.get(date) ?? {};
    const values = Object.fromEntries(keys.map((k) => [k, covered ? row[k] ?? 0 : null])) as Record<K, number | null>;
    return { date, short: shortDay(date), values, complete: date < today };
  });
}
