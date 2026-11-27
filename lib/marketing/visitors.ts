import 'server-only';
import { getEnv } from '../env';
import { startOf } from '../dateRange';
import { BOT_FILTER_SQL, getVisitorPostcodes, runHogQL } from '../posthog';
import type { AreaRow } from '../postcodes';
import type { RangeWindows } from '../types';
import { employerFor } from './employerNames';
import { prettySlug, websiteConfig } from './website';

export interface VisitorsReport {
  /** False when the earlier window is the old website, so "before" figures are left out. */
  compare: boolean;
  pages: { key: string; path: string; title: string; visitors: number; before: number | null }[];
  clicks: { text: string; people: number; clicks: number }[];
  countries: { country: string; visitors: number; before: number | null }[];
  areas: (Omit<AreaRow, 'previousVisitors'> & { before: number | null })[];
  districts: { district: string; town: string; visitors: number }[];
}

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

/** Page title without the " | BlckBx" ending, or a readable version of the address. */
export function pageName(path: string, title: string | null, host: string): string {
  if (host.startsWith('join.')) {
    const slug = (path.split('/')[1] ?? '').toLowerCase().replace(/[^a-z]/g, '');
    if (!slug) return 'Joining site home page';
    const firm = employerFor(slug);
    return firm.key === 'other' ? `Joining site: ${path}` : `${firm.name} joining page`;
  }
  const clean = (title ?? '').replace(/\s*[|–—-]\s*BlckBx( blog)?\s*$/i, '').trim();
  const name = clean && clean.toLowerCase() !== 'blckbx' ? clean : path === '/' || path === '' ? 'Home page' : (prettySlug(path) ?? path);
  return name;
}

/**
 * Pages, clicks and places for the Visitors tab, for the new website only. Clicks are every
 * link or button people pressed, by its words; FAQ questions are on the Summary tab instead.
 */
export async function getVisitorsReport(w: RangeWindows): Promise<VisitorsReport> {
  const env = getEnv();
  const cfg = websiteConfig();
  const compare = w.compare !== false;
  const v = {
    cs: startOf(w.posthog.current),
    ce: `${w.posthog.current.end} 23:59:59`,
    ps: startOf(w.posthog.previous),
    pe: `${w.posthog.previous.end} 23:59:59`,
    hosts: env.websiteHosts,
    faq: cfg.faqElementClass,
  };
  const range = compare ? 'timestamp >= toDateTime({ps}) AND timestamp <= toDateTime({ce})' : 'timestamp >= toDateTime({cs}) AND timestamp <= toDateTime({ce})';
  const cur = 'timestamp >= toDateTime({cs})';
  const prev = 'timestamp <= toDateTime({pe})';
  const base = `properties.$host IN {hosts} AND ${BOT_FILTER_SQL} AND ${range}`;

  const [pages, clicks, countries, postcodes] = await Promise.all([
    runHogQL(
      `SELECT coalesce(properties.$pathname, '/') AS path, any(properties.$host) AS host,
         argMax(coalesce(properties.$title, properties.title), timestamp) AS title,
         uniqIf(person_id, ${cur}) AS visitors, uniqIf(person_id, ${prev}) AS before
       FROM events WHERE event = '$pageview' AND ${base}
       GROUP BY path, properties.$host HAVING visitors > 0 ORDER BY visitors DESC LIMIT 15`,
      v
    ),
    runHogQL(
      `SELECT trim(BOTH ' ' FROM properties.$el_text) AS text, uniq(person_id) AS people, count() AS clicks
       FROM events
       WHERE event = '$autocapture' AND properties.$event_type = 'click' AND ${base} AND ${cur}
         AND notEmpty(coalesce(properties.$el_text, '')) AND NOT match(coalesce(elements_chain, ''), {faq})
       GROUP BY text ORDER BY people DESC, clicks DESC LIMIT 12`,
      v
    ),
    runHogQL(
      `SELECT coalesce(properties.$geoip_country_name, 'Not known') AS country,
         uniqIf(person_id, ${cur}) AS visitors, uniqIf(person_id, ${prev}) AS before
       FROM events WHERE event = '$pageview' AND ${base}
       GROUP BY country HAVING visitors > 0 ORDER BY visitors DESC LIMIT 10`,
      v
    ),
    getVisitorPostcodes(w),
  ]);

  const ok = postcodes.state === 'ok' ? postcodes : null;
  return {
    compare,
    pages: pages.results.map((r) => ({
      key: `${r[1]}${r[0]}`,
      path: String(r[0]),
      title: pageName(String(r[0]), r[2] == null ? null : String(r[2]), String(r[1] ?? '')),
      visitors: num(r[3]),
      before: compare ? num(r[4]) : null,
    })),
    clicks: clicks.results.map((r) => ({ text: String(r[0]), people: num(r[1]), clicks: num(r[2]) })),
    countries: countries.results.map((r) => ({ country: String(r[0]), visitors: num(r[1]), before: compare ? num(r[2]) : null })),
    areas: (ok?.areas ?? [])
      .filter((a) => a.uk && a.visitors > 0)
      .slice(0, 10)
      .map(({ previousVisitors, ...a }) => ({ ...a, before: compare ? previousVisitors : null })),
    districts: (ok?.districts ?? [])
      .filter((d) => d.district && d.visitors > 0)
      .slice(0, 10)
      .map((d) => ({ district: d.district as string, town: d.city, visitors: d.visitors })),
  };
}
