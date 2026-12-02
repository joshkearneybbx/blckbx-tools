import { parseRange } from './dateRange';
import { hogTime, WEBSITE_LAUNCH_AT } from './marketing/launch';
import { getMarketingPeriod, parseCustomRange, parsePeriodKey, type MarketingPeriod } from './marketing/period';
import { searchWindows } from './marketing/search';
import { CHANNELS, type Channel, type Period, type RangeInput, type RangeWindows } from './types';

/** A window with no data in it, for "nothing to compare with". */
const EMPTY: Period = { start: '1970-01-01', end: '1970-01-01' };
const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`);

/**
 * Windows for the shared period picker. Website figures start at the new site's launch and are
 * compared only with an earlier window that is wholly the new site. Google figures end two days ago.
 */
export function windowsFromPeriod(period: MarketingPeriod, now: number = Date.now()): RangeWindows {
  const launchDay = WEBSITE_LAUNCH_AT.slice(0, 10);
  const c = period.current;
  const current: Period =
    c.end < launchDay ? EMPTY : c.start <= launchDay ? { start: launchDay, end: c.end, from: hogTime(WEBSITE_LAUNCH_AT) } : { start: c.start, end: c.end };
  const compare = period.comparable && period.previous.start > launchDay;
  const g = searchWindows(period, now);
  return {
    days: current === EMPTY ? 0 : Math.round((dayMs(current.end) - dayMs(current.start)) / 86_400_000) + 1,
    compare,
    compareGsc: Boolean(g.previous),
    posthog: { current, previous: compare ? period.previous : EMPTY },
    gsc: { current: g.current ?? EMPTY, previous: g.previous ?? EMPTY },
  };
}

/**
 * Query-string parsing for routes. Only enum values ever reach the data layer.
 * period=… (the dashboard's shared picker) wins over the older range=7|28|90.
 */
export function rangeArg(url: URL): RangeInput {
  if (url.searchParams.has('period')) {
    const key = parsePeriodKey(url.searchParams.get('period'));
    const custom = key === 'custom' ? parseCustomRange(url.searchParams.get('from'), url.searchParams.get('to')) : null;
    return windowsFromPeriod(getMarketingPeriod(key, Date.now(), custom));
  }
  return parseRange(url.searchParams.get('range'));
}

export function channelArg(url: URL): Channel | null {
  const raw = url.searchParams.get('channel');
  if (!raw) return null;
  return (CHANNELS as string[]).includes(raw) ? (raw as Channel) : null;
}

export function panelError(source: string, panel: string, err: unknown): Response {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[${source}] panel "${panel}" failed:`, message);
  return Response.json({ error: "We couldn't load this just now. Try again shortly." }, { status: 502 });
}
