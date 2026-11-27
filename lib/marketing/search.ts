import 'server-only';
import { getEnv } from '../env';
import { countryName } from '../countries';
import { gscQuery, type GscApiRow } from '../gsc';
import { isBrandedQuery } from '../classify';
import type { Period } from '../types';
import { compared, formatRange, londonToday, type Compared, type MarketingPeriod } from './period';

/**
 * Google search for the selected period, from Search Console. Google's
 * figures run about two days behind, so the window ends two days ago at the
 * latest, and the earlier window is cut to the same number of days.
 */
const DAY_MS = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export interface SearchWindows {
  current: Period | null;
  previous: Period | null;
  /** Set when Google's lag shortened the chosen period. */
  lagNote: string | null;
}

export function searchWindows(period: MarketingPeriod, now: number = Date.now()): SearchWindows {
  const lastGoogleDay = iso(londonToday(now) - 2 * DAY_MS);
  const end = period.current.end > lastGoogleDay ? lastGoogleDay : period.current.end;
  if (end < period.current.start) {
    return { current: null, previous: null, lagNote: 'Google figures run about two days behind, so there are none for these dates yet.' };
  }
  const current = { start: period.current.start, end };
  const days = Math.round((ms(end) - ms(current.start)) / DAY_MS) + 1;
  const previous = period.comparable ? { start: period.previous.start, end: iso(ms(period.previous.start) + (days - 1) * DAY_MS) } : null;
  return {
    current,
    previous,
    lagNote: end !== period.current.end ? `Google figures run about two days behind, so these cover ${formatRange(current)}.` : null,
  };
}

/** Case-insensitive RE2 pattern for the brand terms (Search Console's includingRegex). */
export function brandRegex(terms: string[]): string {
  const escaped = terms.map((t) => t.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean);
  return `(?i)(${escaped.join('|')})`;
}

function totals(rows: GscApiRow[]) {
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  const impressions = rows.reduce((s, r) => s + r.impressions, 0);
  const posWeighted = rows.reduce((s, r) => s + r.position * r.impressions, 0);
  return { clicks, impressions, position: impressions > 0 ? posWeighted / impressions : null };
}

export interface SearchRow {
  key: string;
  label: string;
  branded?: boolean;
  clicks: number;
  impressions: number;
  position: number;
  previousPosition: number | null;
  previousClicks: number | null;
}

export type SearchReport =
  | { connected: false; reason: string }
  | {
      connected: true;
      scope: SearchScope;
      windows: SearchWindows;
      clicks: Compared;
      impressions: Compared;
      clickRate: { value: number | null; previous: number | null };
      position: { value: number | null; previous: number | null };
      branded: { impressions: Compared; clicks: Compared };
      daily: { date: string; short: string; complete: boolean; values: { clicks: number | null; impressions: number | null; branded: number | null } }[];
      queries: SearchRow[];
      pages: SearchRow[];
      countries: { name: string; clicks: number; impressions: number }[];
      notes: string[];
    };

function shortDay(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  return `${d.getUTCDate()} ${d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}`;
}

/** Readable page names: "/blog/…" for the main site, a plain label for subdomains like Activities in London. */
export function pageLabel(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '');
    if (host === 'blckbx.co.uk') return path || 'Home page';
    if (host === 'activitiesinlondon.blckbx.co.uk') {
      const activity = /^\/activity\/([^/]+)/i.exec(path);
      if (activity) return `Activities in London: activity ${activity[1].slice(0, 8).toLowerCase()}`;
      return `Activities in London${path ? ` ${path}` : ''}`;
    }
    return `${host}${path}`;
  } catch {
    return url;
  }
}

function joinPrevious(cur: GscApiRow[], prev: GscApiRow[] | null, label: (k: string) => string): SearchRow[] {
  const p = new Map((prev ?? []).map((r) => [r.keys[0], r]));
  return cur.map((r) => {
    const before = prev ? p.get(r.keys[0]) : undefined;
    return {
      key: r.keys[0],
      label: label(r.keys[0]),
      clicks: r.clicks,
      impressions: r.impressions,
      position: r.position,
      previousPosition: before ? before.position : null,
      previousClicks: prev ? before?.clicks ?? 0 : null,
    };
  });
}

/**
 * Which pages count. "main" is blckbx.co.uk itself, the site the new website
 * replaced, matching the launch-day baseline (page contains https://blckbx.co.uk/).
 * "all" is the whole Search Console property, including every subdomain such as
 * activitiesinlondon.blckbx.co.uk and blog.blckbx.co.uk.
 */
export type SearchScope = 'main' | 'all';
export const MAIN_SITE_PREFIX = 'https://blckbx.co.uk/';

export function parseSearchScope(raw: string | null | undefined): SearchScope {
  return raw === 'all' ? 'all' : 'main';
}

export async function getSearchReport(period: MarketingPeriod, now: number = Date.now(), scope: SearchScope = 'main'): Promise<SearchReport> {
  const env = getEnv();
  if (!env.gsc.available) return { connected: false, reason: "Google Search Console isn't connected yet." };
  const windows = searchWindows(period, now);
  if (!windows.current) {
    return {
      connected: true,
      scope,
      windows,
      clicks: compared(null, null),
      impressions: compared(null, null),
      clickRate: { value: null, previous: null },
      position: { value: null, previous: null },
      branded: { impressions: compared(null, null), clicks: compared(null, null) },
      daily: [],
      queries: [],
      pages: [],
      countries: [],
      notes: [],
    };
  }
  const cur = windows.current;
  const prev = windows.previous;
  const site = scope === 'main' ? [{ dimension: 'page', operator: 'contains', expression: MAIN_SITE_PREFIX }] : [];
  // Searches for BlckBx are counted across the whole property in both views. Filtering by page
  // switches Google to counting each page shown, so one brand search with sitelinks would count
  // several times (2,066 against 812 searches in the 28 days to 26 November).
  const brand = [{ dimension: 'query', operator: 'includingRegex', expression: brandRegex(env.brandTerms) }];
  const all = site.length ? site : undefined;

  const [byDay, prevByDay, brandByDay, prevBrandByDay, queries, prevQueries, pages, prevPages, countries] = await Promise.all([
    gscQuery({ dimensions: ['date'], filters: all, period: cur, rowLimit: 500 }),
    prev ? gscQuery({ dimensions: ['date'], filters: all, period: prev, rowLimit: 500 }) : null,
    gscQuery({ dimensions: ['date'], filters: brand, period: cur, rowLimit: 500 }),
    prev ? gscQuery({ dimensions: ['date'], filters: brand, period: prev, rowLimit: 500 }) : null,
    gscQuery({ dimensions: ['query'], filters: all, period: cur, rowLimit: 250 }),
    prev ? gscQuery({ dimensions: ['query'], filters: all, period: prev, rowLimit: 1000 }) : null,
    gscQuery({ dimensions: ['page'], filters: all, period: cur, rowLimit: 250 }),
    prev ? gscQuery({ dimensions: ['page'], filters: all, period: prev, rowLimit: 1000 }) : null,
    gscQuery({ dimensions: ['country'], filters: all, period: cur, rowLimit: 50 }),
  ]);

  const t = totals(byDay);
  const pt = prevByDay ? totals(prevByDay) : null;
  const b = totals(brandByDay);
  const pb = prevBrandByDay ? totals(prevBrandByDay) : null;

  const dayMap = new Map(byDay.map((r) => [r.keys[0], r]));
  const brandMap = new Map(brandByDay.map((r) => [r.keys[0], r]));
  const daily: Extract<SearchReport, { connected: true }>['daily'] = [];
  for (let d = ms(cur.start); d <= ms(cur.end); d += DAY_MS) {
    const day = iso(d);
    daily.push({
      date: day,
      short: shortDay(day),
      complete: true,
      // Google reports no row for a day with nothing, which is a real zero.
      values: { clicks: dayMap.get(day)?.clicks ?? 0, impressions: dayMap.get(day)?.impressions ?? 0, branded: brandMap.get(day)?.impressions ?? 0 },
    });
  }

  const queryRows = joinPrevious(queries, prevQueries, (k) => k).map((r) => ({ ...r, branded: isBrandedQuery(r.key, env.brandTerms) }));

  return {
    connected: true,
    scope,
    windows,
    clicks: compared(t.clicks, pt?.clicks ?? null),
    impressions: compared(t.impressions, pt?.impressions ?? null),
    clickRate: { value: t.impressions ? t.clicks / t.impressions : null, previous: pt && pt.impressions ? pt.clicks / pt.impressions : null },
    position: { value: t.position, previous: pt?.position ?? null },
    branded: { impressions: compared(b.impressions, pb?.impressions ?? null), clicks: compared(b.clicks, pb?.clicks ?? null) },
    daily,
    queries: queryRows.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 50),
    pages: joinPrevious(pages, prevPages, pageLabel)
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
      .slice(0, 10),
    countries: countries
      .map((r) => ({ name: countryName(r.keys[0]), clicks: r.clicks, impressions: r.impressions }))
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
      .slice(0, 8),
    notes: [
      'Times shown is how often a page appeared in Google results. It is not the number of searches made.',
      'Searches for BlckBx count the times we were shown for searches containing our name or a common misspelling, across every BlckBx site in both views. Google hides some rare searches for privacy, so this is a minimum.',
      'Average position: 1 is the top result, so a lower number is better. It is an average across all searches, not a fixed ranking.',
      scope === 'main'
        ? 'Main website only: blckbx.co.uk pages, the same as the launch-day baseline. Activities in London and other subdomains are left out.'
        : 'All blckbx.co.uk sites, including Activities in London, the blog address and other subdomains.',
    ],
  };
}
