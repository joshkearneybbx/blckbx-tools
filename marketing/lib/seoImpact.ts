import 'server-only';
import type { SeoChange } from './db/schema';
import { getGscKpis, gscQuery } from './gsc';
import { runHogQL } from './posthog';
import { mockBlogPosthogRows } from './mock/posthogMock';
import { getEnv } from './env';
import { normalizePath } from './paths';

export type ImpactVerdict =
  | 'Measuring'
  | 'Partial'
  | 'Improved'
  | 'No clear change'
  | 'Worse'
  | 'Not enough data';

export interface ImpactMetrics {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  pageviews: number;
  visitors: number;
  signups: number;
  conversionRate: number;
}

export interface ImpactResult {
  verdict: ImpactVerdict;
  changePct: number | null;
  partial: boolean;
  targetMetric: SeoChange['targetMetric'];
  before: ImpactMetrics;
  after: ImpactMetrics;
  /** daily target-metric series across before+after, for the detail chart */
  series: { date: string; value: number }[] | null;
  shipDate: string;
  overlapping: boolean;
  overlapNote: string | null;
  disclaimer: string;
}

const GSC_MIN_IMPRESSIONS = 100;
const POSTHOG_MIN_VISITORS = 50;
const THRESHOLD = 0.1;

const METRIC_SOURCE: Record<SeoChange['targetMetric'], 'gsc' | 'posthog' | 'none'> = {
  clicks: 'gsc',
  ctr: 'gsc',
  position: 'gsc',
  conversion_rate: 'posthog',
  other: 'none',
};

/**
 * Pure verdict logic (unit-tested): volume gates + 10% threshold.
 * Until 28 days (+ GSC lag) have passed results are partial; "Measuring"
 * shows while there isn't enough data to compare at all.
 */
export function evaluateImpact(
  before: ImpactMetrics,
  after: ImpactMetrics,
  targetMetric: SeoChange['targetMetric'],
  daysSinceShipped: number
): { verdict: ImpactVerdict; changePct: number | null; partial: boolean } {
  const partial = daysSinceShipped < 30 && daysSinceShipped >= 0;
  if (daysSinceShipped < 0) return { verdict: 'Measuring', changePct: null, partial: true };

  const source = METRIC_SOURCE[targetMetric];
  const insufficient =
    (source === 'gsc' && (before.impressions < GSC_MIN_IMPRESSIONS || after.impressions < GSC_MIN_IMPRESSIONS)) ||
    (source === 'posthog' && (before.visitors < POSTHOG_MIN_VISITORS || after.visitors < POSTHOG_MIN_VISITORS));
  if (source === 'none' || insufficient) {
    return { verdict: partial ? 'Measuring' : 'Not enough data', changePct: null, partial };
  }

  const pick = (m: ImpactMetrics): number => {
    switch (targetMetric) {
      case 'clicks':
        return m.clicks;
      case 'ctr':
        return m.ctr;
      case 'position':
        return m.position;
      case 'conversion_rate':
        return m.conversionRate;
      default:
        return 0;
    }
  };
  const beforeV = pick(before);
  const afterV = pick(after);
  if (beforeV === 0) return { verdict: partial ? 'Measuring' : 'Not enough data', changePct: null, partial };

  const changePct = (afterV - beforeV) / beforeV;
  // For position, lower is better.
  const improvement = targetMetric === 'position' ? -changePct : changePct;
  const verdict: ImpactVerdict =
    improvement > THRESHOLD ? 'Improved' : improvement < -THRESHOLD ? 'Worse' : 'No clear change';
  return { verdict, changePct, partial };
}

/** Changes on the same page within 28 days of each other can't be separated. */
export function hasOverlappingChanges(
  change: { pagePath: string; shippedAt: Date | string },
  others: { pagePath: string; shippedAt: Date | string }[]
): boolean {
  const t = new Date(change.shippedAt).getTime();
  return others.some(
    (o) =>
      o !== change &&
      o.pagePath === change.pagePath &&
      Math.abs(new Date(o.shippedAt).getTime() - t) <= 28 * 86_400_000
  );
}

const zeroMetrics = (): ImpactMetrics => ({
  clicks: 0,
  impressions: 0,
  ctr: 0,
  position: 0,
  pageviews: 0,
  visitors: 0,
  signups: 0,
  conversionRate: 0,
});

function fillMetrics(
  gsc: { clicks: number; impressions: number; ctr: number; position: number },
  ph: { pageviews: number; visitors: number; signups: number }
): ImpactMetrics {
  return {
    clicks: gsc.clicks,
    impressions: gsc.impressions,
    ctr: gsc.ctr,
    position: gsc.position,
    pageviews: ph.pageviews,
    visitors: ph.visitors,
    signups: ph.signups,
    conversionRate: ph.visitors > 0 ? ph.signups / ph.visitors : 0,
  };
}

function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

interface Window {
  start: string;
  end: string;
}

async function gscPathMetrics(path: string, window: Window) {
  const rows = await gscQuery({
    dimensions: ['page'],
    filters: [{ dimension: 'page', operator: 'equals', expression: path }],
    period: window,
    rowLimit: 5,
  });
  return {
    clicks: rows.reduce((s, r) => s + r.clicks, 0),
    impressions: rows.reduce((s, r) => s + r.impressions, 0),
    ctr: rows[0]?.ctr ?? 0,
    position: rows[0]?.position ?? 0,
  };
}

async function posthogPathMetrics(path: string, window: Window) {
  const env = getEnv();
  if (env.mockPosthog) {
    const row = mockBlogPosthogRows([path], window)[0];
    return {
      pageviews: row?.pageviews ?? 0,
      visitors: row?.readers ?? 0,
      signups: row?.signupsFromReaders ?? 0,
    };
  }
  const time = { start: `${window.start} 00:00:00`, end: `${window.end} 23:59:59` };
  const { results } = await runHogQL(
    `SELECT count() AS pageviews, uniq(person_id) AS readers
     FROM events
     WHERE event = '$pageview' AND properties.$pathname = {path}
       AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})`,
    { ...time, path }
  );
  const { results: signupRows } = await runHogQL(
    `WITH readers AS (
       SELECT person_id, min(timestamp) AS first_read
       FROM events
       WHERE event = '$pageview' AND properties.$pathname = {path}
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
       GROUP BY person_id
     )
     SELECT uniq(e.person_id) FROM readers r
     JOIN events e ON e.person_id = r.person_id
       AND e.event = {conv}
       AND e.timestamp BETWEEN r.first_read AND r.first_read + INTERVAL 7 DAY`,
    { ...time, path, conv: env.conversionEvent }
  );
  return {
    pageviews: Number(results[0]?.[0] ?? 0),
    visitors: Number(results[0]?.[1] ?? 0),
    signups: Number(signupRows[0]?.[0] ?? 0),
  };
}

/**
 * Before/after comparison around shipped_at (spec 11.3). This is a
 * before-and-after comparison, not a controlled test.
 */
export async function measureChange(
  change: SeoChange,
  allChanges: Pick<SeoChange, 'pagePath' | 'shippedAt'>[]
): Promise<ImpactResult> {
  const shipped = new Date(change.shippedAt).getTime();
  const daysSinceShipped = Math.floor((Date.now() - shipped) / 86_400_000);
  const gscEnd = Date.now() - 2 * 86_400_000; // GSC lag

  const before: Window = { start: isoDate(shipped - 28 * 86_400_000), end: isoDate(shipped - 86_400_000) };
  const after: Window = {
    start: isoDate(shipped),
    end: isoDate(Math.min(shipped + 27 * 86_400_000, gscEnd)),
  };

  const overlapping = hasOverlappingChanges(change, allChanges);
  let beforeM = zeroMetrics();
  let afterM = zeroMetrics();
  let series: { date: string; value: number }[] | null = null;

  try {
    if (change.pagePath === '*') {
      // Site-wide: whole-site totals.
      const site = async (window: Window) => {
        const rows = await gscQuery({ dimensions: ['date'], period: window, rowLimit: 90 });
        const clicks = rows.reduce((s, r) => s + r.clicks, 0);
        const impressions = rows.reduce((s, r) => s + r.impressions, 0);
        return {
          clicks,
          impressions,
          ctr: impressions > 0 ? clicks / impressions : 0,
          position: rows.length ? rows.reduce((s, r) => s + r.position, 0) / rows.length : 0,
        };
      };
      const [g1, g2] = await Promise.all([site(before), site(after)]);
      beforeM = fillMetrics(g1, { pageviews: 0, visitors: 0, signups: 0 });
      afterM = fillMetrics(g2, { pageviews: 0, visitors: 0, signups: 0 });
    } else {
      const path = normalizePath(change.pagePath);
      const [g1, g2, p1, p2] = await Promise.all([
        gscPathMetrics(path, before),
        gscPathMetrics(path, after),
        posthogPathMetrics(path, before),
        posthogPathMetrics(path, after),
      ]);
      beforeM = fillMetrics(g1, p1);
      afterM = fillMetrics(g2, p2);
    }

    // Daily series for the detail chart (GSC-backed metrics only).
    if (change.targetMetric !== 'conversion_rate' && change.targetMetric !== 'other') {
      const rows = await gscQuery({
        dimensions: ['date'],
        filters:
          change.pagePath === '*'
            ? undefined
            : [{ dimension: 'page', operator: 'equals', expression: normalizePath(change.pagePath) }],
        period: { start: before.start, end: after.end },
        rowLimit: 90,
      });
      series = rows.map((r) => ({
        date: r.keys[0],
        value: change.targetMetric === 'clicks' ? r.clicks : change.targetMetric === 'ctr' ? r.ctr : r.position,
      }));
    }
  } catch (err) {
    console.warn('[seo-impact] metric fetch failed:', err);
  }

  const { verdict, changePct, partial } = evaluateImpact(
    beforeM,
    afterM,
    change.targetMetric,
    daysSinceShipped
  );
  return {
    verdict,
    changePct,
    partial,
    targetMetric: change.targetMetric,
    before: beforeM,
    after: afterM,
    series,
    shipDate: isoDate(shipped),
    overlapping,
    overlapNote: overlapping ? "Overlapping changes, impact can't be separated." : null,
    disclaimer:
      'This is a before-and-after comparison, not a controlled test. Seasonality and algorithm updates also move the numbers.',
  };
}

/** Whole-site numbers for the change-log summary cards. */
export async function siteTotals() {
  const cur = await getGscKpis(28);
  return { organicClicks: cur.current.clicks };
}
