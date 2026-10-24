import fixture from '../fixtures/gsc-export.json';
import { jitter } from './rng';

export interface GscRow {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

interface DailyRow {
  date: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

interface GscExportRow {
  query?: string;
  page?: string;
  clicks: number;
  impressions: number;
  ctr: number | null;
  position: number;
}

const daily: DailyRow[] = fixture.daily as DailyRow[];
const exportQueries = fixture.queries as unknown as GscExportRow[];
const exportPages = fixture.pages as unknown as GscExportRow[];
const totalClicks = daily.reduce((s, r) => s + r.clicks, 0);
const totalImpressions = daily.reduce((s, r) => s + r.impressions, 0);

function windowTotals(start: string, end: string) {
  let clicks = 0;
  let impressions = 0;
  for (const r of daily) {
    if (r.date >= start && r.date <= end) {
      clicks += r.clicks;
      impressions += r.impressions;
    }
  }
  return { clicks, impressions };
}

/** Real daily rows for the window (zero-filled where the export has no data). */
export function mockGscDaily(start: string, end: string): DailyRow[] {
  const out: DailyRow[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const endMs = new Date(`${end}T00:00:00Z`).getTime();
  while (cursor.getTime() <= endMs) {
    const date = cursor.toISOString().slice(0, 10);
    const row = daily.find((r) => r.date === date);
    out.push(row ?? { date, clicks: 0, impressions: 0, ctr: 0, position: 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

interface QueryOpts {
  dimensions: string[];
  start: string;
  end: string;
  pageContains?: string;
  rowLimit?: number;
}

/**
 * Deterministic, range-scoped stand-in for the GSC API: the real export's
 * query/page totals scaled to the requested window. Values outside the
 * export window are scaled to zero by the window share.
 */
export function mockGscQuery(opts: QueryOpts): GscRow[] {
  const { dimensions, start, end, pageContains, rowLimit = 250 } = opts;

  // Daily rows are already window-specific: no scaling.
  if (dimensions[0] === 'date') {
    return mockGscDaily(start, end)
      .slice(0, rowLimit)
      .map((r) => ({
        keys: [r.date],
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: r.ctr,
        position: r.position,
      }));
  }

  const share = totalClicks === 0 ? 0 : windowTotals(start, end).clicks / totalClicks;

  const base: GscRow[] =
    dimensions[0] === 'query'
      ? exportQueries.map((r) => ({
          keys: [r.query ?? ''],
          clicks: r.clicks,
          impressions: r.impressions,
          ctr: r.ctr ?? 0,
          position: r.position,
        }))
      : exportPages
          .filter((r) => !pageContains || (r.page ?? '').toLowerCase().includes(pageContains.toLowerCase()))
          .map((r) => ({
            keys: [r.page ?? ''],
            clicks: r.clicks,
            impressions: r.impressions,
            ctr: r.ctr ?? 0,
            position: r.position,
          }));

  const scaled = base.map((r) => {
    const key = `${r.keys[0]}|${start}|${end}`;
    const clicks = Math.round(r.clicks * share * jitter(key, 0.25));
    const impressions = Math.round(r.impressions * share * jitter(key + 'i', 0.15));
    return {
      ...r,
      clicks,
      impressions,
      ctr: impressions > 0 ? clicks / impressions : 0,
      position: Number((r.position * jitter(key + 'p', 0.06)).toFixed(2)),
    };
  });

  return scaled.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, rowLimit);
}

export function mockGscTotals(start: string, end: string) {
  const { clicks, impressions } = windowTotals(start, end);
  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: daily
      .filter((r) => r.date >= start && r.date <= end)
      .reduce((acc, r, _i, arr) => acc + r.position / arr.length, 0),
    spark: mockGscDaily(start, end).map((r) => ({ date: r.date, value: r.clicks })),
  };
}

export const mockGscMeta = fixture.meta;
export const mockGscTotalClicks = totalClicks;
export const mockGscTotalImpressions = totalImpressions;
