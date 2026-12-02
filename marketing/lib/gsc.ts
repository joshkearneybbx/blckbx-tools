import 'server-only';
import { google } from 'googleapis';
import { getEnv } from './env';
import { countryName } from './countries';
import { getRanges, rangeInfo } from './dateRange';
import type { Period, Periodized, RangeInput } from './types';
import { mockGscQuery, mockGscTotals } from './mock/gscMock';

export interface GscApiRow {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

let cachedClient: import('googleapis').searchconsole_v1.Searchconsole | null = null;

function parseServiceAccount(json: string): { client_email: string; private_key: string } {
  const raw = json.trim().startsWith('{') ? json : Buffer.from(json, 'base64').toString('utf8');
  return JSON.parse(raw);
}

function getClient() {
  if (cachedClient) return cachedClient;
  const env = getEnv();
  const { client_email, private_key } = parseServiceAccount(env.gsc.serviceAccountJson!);
  const auth = new google.auth.JWT({
    email: client_email,
    key: private_key,
    scopes: ['https://www.googleapis.com/auth/webmasters.readonly'],
  });
  cachedClient = google.searchconsole({ version: 'v1', auth });
  return cachedClient;
}

export interface GscQueryOpts {
  dimensions: string[];
  filters?: { dimension: string; operator: string; expression: string }[];
  period: Period;
  rowLimit?: number;
}

/** Low-level Search Console query (live). Day counts never come from user input. */
export async function gscQuery(opts: GscQueryOpts): Promise<GscApiRow[]> {
  const env = getEnv();
  if (env.mockGsc) {
    const pageFilter = opts.filters?.find((f) => f.dimension === 'page' && f.operator === 'contains');
    return mockGscQuery({
      dimensions: opts.dimensions,
      start: opts.period.start,
      end: opts.period.end,
      pageContains: pageFilter?.expression,
      rowLimit: opts.rowLimit,
    });
  }
  if (!env.gsc.serviceAccountJson) {
    throw new Error('Search Console credentials not configured (set GSC_SERVICE_ACCOUNT_JSON)');
  }
  const client = getClient();
  const res = await client.searchanalytics.query({
    siteUrl: env.gsc.siteUrl,
    requestBody: {
      startDate: opts.period.start,
      endDate: opts.period.end,
      dimensions: opts.dimensions,
      dimensionFilterGroups: opts.filters?.length ? [{ filters: opts.filters }] : undefined,
      rowLimit: opts.rowLimit ?? 250,
      dataState: 'final',
    },
  });
  return (res.data.rows ?? []).map((r) => ({
    keys: r.keys ?? [],
    clicks: r.clicks ?? 0,
    impressions: r.impressions ?? 0,
    ctr: r.ctr ?? 0,
    position: r.position ?? 0,
  }));
}

function totals(rows: GscApiRow[]) {
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  const impressions = rows.reduce((s, r) => s + r.impressions, 0);
  const posWeighted = rows.reduce((s, r) => s + r.position * r.impressions, 0);
  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: impressions > 0 ? posWeighted / impressions : 0,
  };
}

export async function getGscKpis(range: RangeInput) {
  const env = getEnv();
  const windows = getRanges(range).gsc;
  const spark = env.mockGsc
    ? mockGscTotals(windows.current.start, windows.current.end).spark
    : (await gscQuery({ dimensions: ['date'], period: windows.current, rowLimit: 90 })).map((r) => ({
        date: r.keys[0],
        value: r.clicks,
      }));
  const [cur, prev] = await Promise.all([
    env.mockGsc
      ? Promise.resolve(mockGscTotals(windows.current.start, windows.current.end))
      : gscQuery({ dimensions: ['date'], period: windows.current, rowLimit: 90 }).then(totals),
    env.mockGsc
      ? Promise.resolve(mockGscTotals(windows.previous.start, windows.previous.end))
      : gscQuery({ dimensions: ['date'], period: windows.previous, rowLimit: 90 }).then(totals),
  ]);
  return { current: { ...cur, spark }, previous: prev, range: rangeInfo(range, 'gsc') };
}

export async function getGscTraffic(range: RangeInput): Promise<
  Periodized<{ daily: { date: string; clicks: number; impressions: number }[] }>
> {
  const windows = getRanges(range).gsc;
  const [cur, prev] = await Promise.all([
    gscQuery({ dimensions: ['date'], period: windows.current, rowLimit: 90 }),
    gscQuery({ dimensions: ['date'], period: windows.previous, rowLimit: 90 }),
  ]);
  return {
    current: { daily: cur.map((r) => ({ date: r.keys[0], clicks: r.clicks, impressions: r.impressions })) },
    previous: { daily: prev.map((r) => ({ date: r.keys[0], clicks: r.clicks, impressions: r.impressions })) },
    range: rangeInfo(range, 'gsc'),
  };
}

export interface GscQueryMetrics {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  prevClicks: number;
  prevImpressions: number;
  prevPosition: number;
}

export async function getGscQueries(
  range: RangeInput,
  opts: { pageContains?: string } = {}
): Promise<{
  rows: GscQueryMetrics[];
  range: { days: number; compare: boolean; note: string };
}> {
  const windows = getRanges(range).gsc;
  const filters = opts.pageContains ? [{ dimension: 'page', operator: 'contains', expression: opts.pageContains }] : undefined;
  const [cur, prev] = await Promise.all([
    gscQuery({ dimensions: ['query'], filters, period: windows.current, rowLimit: 250 }),
    gscQuery({ dimensions: ['query'], filters, period: windows.previous, rowLimit: 250 }),
  ]);
  const prevMap = new Map(prev.map((r) => [r.keys[0], r]));
  const rows = cur.map((r) => {
    const p = prevMap.get(r.keys[0]);
    return {
      query: r.keys[0],
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: r.ctr,
      position: r.position,
      prevClicks: p?.clicks ?? 0,
      prevImpressions: p?.impressions ?? 0,
      prevPosition: p?.position ?? 0,
    };
  });
  return {
    rows,
    range: { ...rangeInfo(range, 'gsc'), note: 'Google figures run about two days behind.' },
  };
}

export interface GscPageMetrics {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  prevClicks: number;
  prevImpressions: number;
  prevPosition: number;
}

export async function getGscPages(
  range: RangeInput,
  opts: { pageContains?: string } = {}
): Promise<{ rows: GscPageMetrics[]; range: { days: number; compare: boolean; note: string } }> {
  const windows = getRanges(range).gsc;
  const filters = opts.pageContains
    ? [{ dimension: 'page', operator: 'contains', expression: opts.pageContains }]
    : undefined;
  const [cur, prev] = await Promise.all([
    gscQuery({ dimensions: ['page'], filters, period: windows.current, rowLimit: 500 }),
    gscQuery({ dimensions: ['page'], filters, period: windows.previous, rowLimit: 500 }),
  ]);
  const prevMap = new Map(prev.map((r) => [r.keys[0], r]));
  const rows = cur.map((r) => {
    const p = prevMap.get(r.keys[0]);
    return {
      page: r.keys[0],
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: r.ctr,
      position: r.position,
      prevClicks: p?.clicks ?? 0,
      prevImpressions: p?.impressions ?? 0,
      prevPosition: p?.position ?? 0,
    };
  });
  return {
    rows,
    range: { ...rangeInfo(range, 'gsc'), note: 'Google figures run about two days behind.' },
  };
}

export interface GscCountryMetrics {
  code: string;
  name: string;
  clicks: number;
  impressions: number;
  ctr: number;
  prevClicks: number;
  prevImpressions: number;
}

/**
 * Where people search from. Search Console reports this per country only —
 * there is no city or postcode dimension, and no per-person data.
 */
export async function getGscCountries(
  range: RangeInput,
  opts: { pageContains?: string } = {}
): Promise<{
  rows: GscCountryMetrics[];
  totals: { clicks: number; prevClicks: number };
  range: { days: number; compare: boolean; note: string };
}> {
  const windows = getRanges(range).gsc;
  const filters = opts.pageContains ? [{ dimension: 'page', operator: 'contains', expression: opts.pageContains }] : undefined;
  const [cur, prev] = await Promise.all([
    gscQuery({ dimensions: ['country'], filters, period: windows.current, rowLimit: 200 }),
    gscQuery({ dimensions: ['country'], filters, period: windows.previous, rowLimit: 200 }),
  ]);
  const prevMap = new Map(prev.map((r) => [r.keys[0], r]));
  const rows = cur.map((r) => {
    const p = prevMap.get(r.keys[0]);
    return {
      code: r.keys[0],
      name: countryName(r.keys[0]),
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: r.ctr,
      prevClicks: p?.clicks ?? 0,
      prevImpressions: p?.impressions ?? 0,
    };
  });
  return {
    rows,
    totals: {
      clicks: rows.reduce((n, r) => n + r.clicks, 0),
      prevClicks: rows.reduce((n, r) => n + r.prevClicks, 0),
    },
    range: {
      ...rangeInfo(range, 'gsc'),
      note: 'Country is the searcher\'s country as Google reports it. Google has no city or postcode breakdown, and reports no individuals.',
    },
  };
}

/** Used by blog.ts for the join. */
export async function getGscBlogPages(range: RangeInput, blogPathPrefix: string) {
  return getGscPages(range, { pageContains: blogPathPrefix });
}
