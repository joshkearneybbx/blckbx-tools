import type { TrendMonth } from './period';

/** The four sign-up measures. They overlap, so they are charted one at a time, never added up. */
export type TrendMetric = 'members' | 'enquiries' | 'newsletter' | 'blckbook';

export const TREND_METRICS: { key: TrendMetric; label: string; unit: string; source: string }[] = [
  { key: 'members', label: 'New paying members', unit: 'people', source: 'Website' },
  { key: 'enquiries', label: 'Enquiries and call requests', unit: 'people', source: 'Website' },
  { key: 'newsletter', label: 'New email contacts', unit: 'contacts', source: 'Brevo' },
  { key: 'blckbook', label: 'BlckBook sign-ups', unit: 'people', source: 'BlckBook' },
];

export function parseTrendMetric(raw: string | null | undefined): TrendMetric {
  return TREND_METRICS.some((m) => m.key === raw) ? (raw as TrendMetric) : 'members';
}

export interface TrendPoint {
  month: string;
  short: string;
  label: string;
  /** null = no data for that month (before tracking began), never shown as 0. */
  value: number | null;
  /** false for the current, unfinished month. */
  complete: boolean;
  /** e.g. "Data starts 7 November" */
  note?: string;
}

export type TrendResponse =
  | { metric: TrendMetric; label: string; unit: string; connected: false; reason: string; demo?: boolean }
  | {
      metric: TrendMetric;
      label: string;
      unit: string;
      connected: true;
      points: TrendPoint[];
      notes: string[];
      demo?: boolean;
    };

/**
 * Turns per-month counts into chart points. Months that end before the
 * source's first recorded day are null; the month it starts in is marked.
 */
export function buildTrendPoints(months: TrendMonth[], counts: Map<string, number>, dataSince: string | null): TrendPoint[] {
  return months.map((m) => {
    const base = { month: m.key, short: m.short, label: m.label, complete: m.complete };
    if (dataSince && m.end < dataSince) return { ...base, value: null };
    const point: TrendPoint = { ...base, value: counts.get(m.key) ?? 0 };
    if (dataSince && m.start < dataSince) {
      const d = new Date(`${dataSince}T12:00:00Z`);
      point.note = `Data starts ${d.getUTCDate()} ${d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })}`;
    }
    return point;
  });
}
