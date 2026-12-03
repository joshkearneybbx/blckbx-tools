import 'server-only';
import { getEnv } from './env';
import { compared, londonToday, type Compared } from './marketing/period';
import { buildDailyPoints, type DailyPoint } from './marketing/daily';
import { BLCKBOOK_LINKS_TAGGED_FROM, summariseSources, type BlckbookSource } from './marketing/blckbookSources';
import type { Period } from './types';

/**
 * BlckBook (blckbook.app) analytics from its own PostHog project. Events are
 * sent by the BlckBook website (see cortex-xmas-frontend/docs/ANALYTICS.md):
 * gift_opened, retailer_clicked, gift_saved, shelf_opened, category_opened,
 * registration_started, verification_succeeded, …
 *
 * Every query is fixed text; dates and hosts are passed as HogQL values.
 */
async function hogql(query: string, values: Record<string, unknown>): Promise<unknown[][]> {
  const { host, projectId, personalApiKey } = getEnv().blckbook;
  if (!personalApiKey) throw new Error('BlckBook analytics is not connected (set BLCKBOOK_POSTHOG_API_KEY).');
  const res = await fetch(`${host}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${personalApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query, values } }),
    cache: 'no-store',
  });
  // Status only: PostHog error bodies can echo the query.
  if (!res.ok) throw new Error(`BlckBook PostHog query failed (${res.status})`);
  return ((await res.json()) as { results?: unknown[][] }).results ?? [];
}

const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v) || 0);

const CUR = 'toDate(timestamp) >= toDate({cs}) AND toDate(timestamp) <= toDate({ce})';
const PREV = 'toDate(timestamp) >= toDate({ps}) AND toDate(timestamp) <= toDate({pe})';
const SITE = 'properties.$host IN {hosts}';
/** New accounts: first-time verification, not a returning member re-verifying. */
const SIGNUP = "event = 'verification_succeeded' AND properties.source != 'existing_verification'";
/**
 * Going from BlckBook to BlckBx: the "Need a hand?" button (BlckBook's own event), or any link to
 * blckbx.co.uk. The button is the main route; direct links are counted too in case one is added.
 */
const BLCKBX_LINK = `(event = 'need_a_hand_clicked' OR (event = '$autocapture' AND match(elements_chain, 'href="https?://(www\\\\.)?blckbx\\\\.co\\\\.uk')))`;

/**
 * Real gift-list failures: server errors and lost connections. Excludes
 * "guide_changed" (the guide was edited while open, so the page reloads it)
 * and "registration_required" (a visitor who isn't signed in), which are expected.
 */
export const LOAD_FAILURE =
  "event = 'catalogue_load_failed' AND coalesce(toString(properties.error_code), '') NOT IN ('guide_changed', 'registration_required', 'persona_changed')";

export const SUMMARY_METRICS = {
  visitors: "event = '$pageview'",
  signups: SIGNUP,
  openers: "event = 'gift_opened'",
  shoppers: "event = 'retailer_clicked'",
  savers: "event = 'gift_saved'",
  blckbxClickers: BLCKBX_LINK,
} as const;

export const COUNT_METRICS = {
  opens: "event = 'gift_opened'",
  retailerClicks: "event = 'retailer_clicked'",
  saves: "event = 'gift_saved'",
  shares: "event = 'gift_share_link_copied'",
  blckbxClicks: BLCKBX_LINK,
  pageviews: "event = '$pageview'",
  loadFailures: LOAD_FAILURE,
} as const;

export function buildSummaryQuery(): string {
  const cols: string[] = [];
  for (const [name, cond] of Object.entries(SUMMARY_METRICS)) {
    cols.push(`uniqIf(person_id, (${cond}) AND ${CUR}) AS ${name}`);
    cols.push(`uniqIf(person_id, (${cond}) AND ${PREV}) AS ${name}_prev`);
  }
  for (const [name, cond] of Object.entries(COUNT_METRICS)) {
    cols.push(`countIf((${cond}) AND ${CUR}) AS ${name}`);
    cols.push(`countIf((${cond}) AND ${PREV}) AS ${name}_prev`);
  }
  return `SELECT ${cols.join(',\n  ')}
FROM events
WHERE ${SITE} AND toDate(timestamp) >= toDate({ps}) AND toDate(timestamp) <= toDate({ce})`;
}

const TOP_GIFTS = `SELECT replaceOne(toString(properties.product_id), 'entities/', '') AS pid,
  any(properties.product_name) AS name,
  anyIf(properties.$pathname, event = 'gift_opened') AS opened_on,
  countIf(event = 'gift_opened') AS opens,
  uniqIf(person_id, event = 'gift_opened') AS openers,
  countIf(event = 'retailer_clicked') AS clicks,
  uniqIf(person_id, event = 'retailer_clicked') AS clickers,
  countIf(event = 'gift_saved') AS saves
FROM events
WHERE event IN ('gift_opened', 'retailer_clicked', 'gift_saved')
  AND startsWith(toString(properties.product_id), 'entities/')
  AND ${SITE} AND ${CUR}
GROUP BY pid
ORDER BY opens DESC, clicks DESC
LIMIT 10`;

const TOP_SHELVES = `SELECT event, toString(properties.scope_key) AS scope, uniq(person_id) AS people
FROM events
WHERE event IN ('shelf_opened', 'category_opened', 'personality_opened')
  AND properties.scope_key IS NOT NULL AND ${SITE} AND ${CUR}
GROUP BY event, scope
ORDER BY people DESC
LIMIT 60`;

/**
 * Of the people who opened a gift, how many also clicked through to a shop,
 * counted per person so the share is a real rate (never above 100%).
 */
const SHOP_THROUGH = `SELECT
  countIf(w = 'c' AND opened), countIf(w = 'c' AND opened AND shopped),
  countIf(w = 'p' AND opened), countIf(w = 'p' AND opened AND shopped)
FROM (
  SELECT person_id,
    multiIf(${CUR}, 'c', ${PREV}, 'p', 'x') AS w,
    max(event = 'gift_opened') AS opened,
    max(event = 'retailer_clicked') AS shopped
  FROM events
  WHERE event IN ('gift_opened', 'retailer_clicked') AND ${SITE}
    AND toDate(timestamp) >= toDate({ps}) AND toDate(timestamp) <= toDate({ce})
  GROUP BY person_id, w
)`;

export const DAILY_KEYS = ['visitors', 'openers', 'shoppers', 'signups'] as const;
export type DailyKey = (typeof DAILY_KEYS)[number];

const DAILY = `SELECT toString(toDate(timestamp)) AS day,
  uniqIf(person_id, event = '$pageview') AS visitors,
  uniqIf(person_id, event = 'gift_opened') AS openers,
  uniqIf(person_id, event = 'retailer_clicked') AS shoppers,
  uniqIf(person_id, ${SIGNUP}) AS signups
FROM events
WHERE ${SITE} AND ${CUR}
GROUP BY day`;

/**
 * How each visitor first arrived in the period: UTM tags, referrer and whether
 * the first page was a shared gift list. Grouped into plain-English channels in
 * lib/marketing/blckbookSources.ts. One row per distinct first visit, so every
 * person is counted once.
 */
const FIRST_VISIT = (prop: string) => `argMinIf(coalesce(toString(${prop}), ''), timestamp, event = '$pageview')`;
const SOURCES = `SELECT us, um, uc, uco, ref, shared, count() AS people, countIf(su) AS signups, countIf(op) AS openers
FROM (
  SELECT person_id,
    ${FIRST_VISIT('properties.utm_source')} AS us,
    ${FIRST_VISIT('properties.utm_medium')} AS um,
    ${FIRST_VISIT('properties.utm_campaign')} AS uc,
    ${FIRST_VISIT('properties.utm_content')} AS uco,
    ${FIRST_VISIT('properties.$referring_domain')} AS ref,
    argMinIf(startsWith(coalesce(properties.$pathname, ''), '/collections/shared'), timestamp, event = '$pageview') AS shared,
    max(${SIGNUP}) AS su,
    max(event = 'gift_opened') AS op,
    countIf(event = '$pageview') AS pageviews
  FROM events
  WHERE ${SITE} AND ${CUR}
  GROUP BY person_id
)
WHERE pageviews > 0
GROUP BY us, um, uc, uco, ref, shared
LIMIT 1000`;

/** Most active signed-up members. BlckBook does not send names or emails yet. */
const TOP_MEMBERS = `SELECT toString(person_id) AS pid,
  any(person.properties.email) AS email,
  any(person.properties.name) AS name,
  countIf(event = 'gift_opened') AS opens,
  countIf(event = 'gift_saved') AS saves,
  countIf(event = 'retailer_clicked') AS clicks,
  uniq(toDate(timestamp)) AS days
FROM events
WHERE event IN ('gift_opened', 'gift_saved', 'retailer_clicked')
  AND ${SITE} AND ${CUR}
  AND person_id IN (SELECT person_id FROM events WHERE event = 'verification_succeeded')
GROUP BY person_id
ORDER BY opens + 3 * saves + 3 * clicks DESC
LIMIT 5`;

export interface BlckbookGift {
  id: string;
  name: string | null;
  /** The BlckBook page it was opened on, for a "view on BlckBook" link. */
  link: string;
  opens: number;
  openers: number;
  /** Clicks through to the shop's website. */
  shopClicks: number;
  shopClickers: number;
  saves: number;
}

export interface BlckbookMember {
  /** Named if BlckBook shares it, otherwise a code that stays the same between periods. */
  label: string;
  identified: boolean;
  opens: number;
  saves: number;
  shopClicks: number;
  activeDays: number;
}

export interface BlckbookReport {
  connected: true;
  visitors: Compared;
  signups: Compared;
  giftOpens: Compared;
  peopleWhoOpened: Compared;
  shopClicks: Compared;
  peopleWhoWentToShop: Compared;
  saves: Compared;
  shares: Compared;
  blckbxClicks: Compared;
  peopleWhoClickedToBlckbx: Compared;
  /** Of people who opened a gift, the share who clicked through to a shop. */
  shopClickThrough: number | null;
  topGifts: BlckbookGift[];
  topShelves: { kind: 'Shelf' | 'Category' | 'Personality'; name: string; people: number }[];
  /** Separate rankings, by different people. */
  browse: { shelves: BrowseRow[]; personalities: BrowseRow[]; categories: BrowseRow[] };
  /** Of people who opened a gift, how many went on to a shop: same people, so a valid rate. */
  shopThrough: { opened: number; shopped: number; rate: number | null; previousRate: number | null };
  daily: DailyPoint<DailyKey>[];
  /** Real problems worth passing on, shown prominently. */
  attention: string[];
  topMembers: BlckbookMember[];
  /** Where visitors came from: each person once, by their first visit in the period. */
  sources: BlckbookSource[];
  /** The period starts before links were tagged, so most of it shows as "no referrer". */
  sourcesBeforeTagging: boolean;
  /** When BlckBook data starts, and how much of each window it covers. */
  coverage: { dataSince: string | null; current: CoverageState; previous: CoverageState };
  notes: string[];
}

export type CoverageState = 'full' | 'partial' | 'none';

export interface BrowseRow {
  name: string;
  people: number;
}

const DEFAULT_GUIDE = '/collections/christmas-gift-guide-2026';

/** Link to the gift on BlckBook, on the guide it was opened from. Staff signed in to BlckBook can see it. */
export function giftLink(id: string, openedOn: unknown): string {
  const guide = typeof openedOn === 'string' ? /^\/collections\/[a-z0-9-]+/.exec(openedOn)?.[0] : undefined;
  const path = guide && guide !== '/collections/shared' ? guide : DEFAULT_GUIDE;
  return `https://blckbook.app${path}?gift=${encodeURIComponent(`entities/${id}`)}`;
}

/** "Member 9C1E": the end of the analytics id, stable across periods, not a name. */
export function memberCode(personId: string): string {
  return `Member ${personId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase()}`;
}

/** How much of a window falls on or after the first recorded day. */
export function coverageFor(p: Period, dataSince: string | null): CoverageState {
  if (!dataSince || p.end < dataSince) return 'none';
  return p.start < dataSince ? 'partial' : 'full';
}

let dataStartCache: { at: number; value: string | null } | null = null;

/** First day (UTC) with any BlckBook event. Cached for an hour. */
export async function getBlckbookDataStart(): Promise<string | null> {
  if (dataStartCache && Date.now() - dataStartCache.at < 3_600_000) return dataStartCache.value;
  const rows = await hogql(`SELECT toString(toDate(min(timestamp))) FROM events WHERE ${SITE} AND timestamp >= '2020-01-01'`, {
    hosts: getEnv().blckbook.siteHosts,
  });
  const raw = rows[0]?.[0];
  // An empty project returns 1970-01-01 for min().
  const value = typeof raw === 'string' && raw > '2000-01-01' ? raw : null;
  dataStartCache = { at: Date.now(), value };
  return value;
}

/** New BlckBook accounts per UK calendar month, from `start` (YYYY-MM-DD) onwards. */
export async function getBlckbookSignupsByMonth(start: string, end: string): Promise<Map<string, number>> {
  const rows = await hogql(
    `SELECT formatDateTime(toStartOfMonth(toTimeZone(timestamp, 'Europe/London')), '%Y-%m') AS month,
       uniq(person_id) AS people
     FROM events
     WHERE ${SIGNUP} AND ${SITE}
       AND toDate(toTimeZone(timestamp, 'Europe/London')) >= toDate({start})
       AND toDate(toTimeZone(timestamp, 'Europe/London')) <= toDate({end})
     GROUP BY month`,
    { start, end, hosts: getEnv().blckbook.siteHosts }
  );
  return new Map(rows.map((r) => [String(r[0]), num(r[1])]));
}

export function prettyScope(scope: string): string {
  const s = scope.replace(/[-_]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function getBlckbookReport(current: Period, previous: Period): Promise<BlckbookReport> {
  const env = getEnv();
  const values = {
    cs: current.start,
    ce: current.end,
    ps: previous.start,
    pe: previous.end,
    hosts: env.blckbook.siteHosts,
  };
  const [dataSince, summaryRows, giftRows, shelfRows, memberRows, throughRows, dailyRows, sourceRows] = await Promise.all([
    getBlckbookDataStart(),
    hogql(buildSummaryQuery(), values),
    hogql(TOP_GIFTS, values),
    hogql(TOP_SHELVES, values),
    hogql(TOP_MEMBERS, values),
    hogql(SHOP_THROUGH, values),
    hogql(DAILY, values),
    // Optional extra: the rest of the page still loads if this one fails.
    hogql(SOURCES, values).catch(() => null),
  ]);

  const names = [...Object.keys(SUMMARY_METRICS), ...Object.keys(COUNT_METRICS)].flatMap((k) => [k, `${k}_prev`]);
  const row = summaryRows[0] ?? [];
  const s = Object.fromEntries(names.map((k, i) => [k, num(row[i])])) as Record<string, number>;
  const coverage = {
    dataSince,
    current: coverageFor(current, dataSince),
    previous: coverageFor(previous, dataSince),
  };
  // Before BlckBook launched there is no data, which is not the same as zero.
  // A partly covered earlier window would understate "last time", so it is not compared.
  const c = (k: string) =>
    compared(
      coverage.current === 'none' ? null : s[k],
      coverage.previous === 'full' && coverage.current !== 'none' ? s[`${k}_prev`] : null
    );

  const topGifts: BlckbookGift[] = giftRows.map((r) => ({
    id: String(r[0]),
    name: typeof r[1] === 'string' && r[1] ? r[1] : null,
    link: giftLink(String(r[0]), r[2]),
    opens: num(r[3]),
    openers: num(r[4]),
    shopClicks: num(r[5]),
    shopClickers: num(r[6]),
    saves: num(r[7]),
  }));

  const kinds: Record<string, 'Shelf' | 'Category' | 'Personality'> = {
    shelf_opened: 'Shelf',
    category_opened: 'Category',
    personality_opened: 'Personality',
  };
  const allShelves = shelfRows.map((r) => ({
    kind: kinds[String(r[0])] ?? 'Shelf',
    name: prettyScope(String(r[1])),
    people: num(r[2]),
  }));
  const topShelves = allShelves.slice(0, 8);
  const ofKind = (k: string) => allShelves.filter((x) => x.kind === k).slice(0, 5).map(({ name, people }) => ({ name, people }));
  const browse = { shelves: ofKind('Shelf'), personalities: ofKind('Personality'), categories: ofKind('Category') };

  const t = (throughRows[0] ?? []).map(num);
  const shopThrough = {
    opened: t[0] ?? 0,
    shopped: t[1] ?? 0,
    rate: coverage.current !== 'none' && t[0] > 0 ? t[1] / t[0] : null,
    previousRate: coverage.previous === 'full' && t[2] > 0 ? t[3] / t[2] : null,
  };

  const dailyMap = new Map(
    dailyRows.map((r) => [String(r[0]), Object.fromEntries(DAILY_KEYS.map((k, i) => [k, num(r[i + 1])])) as Record<DailyKey, number>])
  );
  const today = new Date(londonToday()).toISOString().slice(0, 10);
  const daily = buildDailyPoints(current, DAILY_KEYS, dailyMap, dataSince, today);

  const topMembers: BlckbookMember[] = memberRows.map((r, i) => {
    const email = typeof r[1] === 'string' ? r[1] : '';
    const name = typeof r[2] === 'string' ? r[2] : '';
    return {
      label: name || email || (r[0] ? memberCode(String(r[0])) : `Member ${i + 1}`),
      identified: Boolean(name || email),
      opens: num(r[3]),
      saves: num(r[4]),
      shopClicks: num(r[5]),
      activeDays: num(r[6]),
    };
  });

  const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
  const sources = summariseSources(
    (sourceRows ?? []).map((r) => ({
      utmSource: str(r[0]),
      utmMedium: str(r[1]),
      utmCampaign: str(r[2]),
      utmContent: str(r[3]),
      referrer: str(r[4]),
      sharedList: r[5] === true || r[5] === 1 || r[5] === '1',
      people: num(r[6]),
      signups: num(r[7]),
      openers: num(r[8]),
    }))
  );

  const notes: string[] = [];
  const since = dataSince ? formatDay(dataSince) : null;
  if (since && coverage.current === 'none') {
    notes.push(`BlckBook data starts on ${since}, so there are no figures for this period.`);
  } else if (since && coverage.current === 'partial') {
    notes.push(`BlckBook data starts on ${since}, so this period is only partly covered.`);
  } else if (since && coverage.previous !== 'full') {
    notes.push(`BlckBook data starts on ${since}, so there is no complete earlier period to compare with.`);
  }
  if (topGifts.length && topGifts.every((g) => !g.name)) {
    notes.push('Gift names are not sent to analytics yet, so gifts show as codes. Use "View on BlckBook" to see each one.');
  }
  if (topMembers.length && topMembers.every((m) => !m.identified)) {
    notes.push('BlckBook does not share member names with analytics, so members show as codes that stay the same over time.');
  }
  if (coverage.current !== 'none' && s.blckbxClicks === 0) {
    notes.push('Nobody pressed "Need a hand?" or a link to BlckBx in this period.');
  }
  const attention: string[] = [];
  if (s.pageviews > 0 && s.loadFailures / s.pageviews > 0.05) {
    attention.push(
      `The gift list failed to load ${s.loadFailures.toLocaleString('en-GB')} times because of server or connection errors ` +
        `(about ${Math.round((100 * s.loadFailures) / s.pageviews)} in every 100 page views). Worth passing to the tech team.`
    );
  }
  notes.push('BlckBx team visits are counted too, until BlckBook marks team browsers.');
  notes.push('"Went to the shop" counts clicks to the shop\'s website. Purchases happen there, so we cannot see them.');

  return {
    connected: true,
    visitors: c('visitors'),
    signups: c('signups'),
    giftOpens: c('opens'),
    peopleWhoOpened: c('openers'),
    shopClicks: c('retailerClicks'),
    peopleWhoWentToShop: c('shoppers'),
    saves: c('saves'),
    shares: c('shares'),
    blckbxClicks: c('blckbxClicks'),
    peopleWhoClickedToBlckbx: c('blckbxClickers'),
    shopClickThrough: shopThrough.rate,
    topGifts,
    topShelves,
    browse,
    shopThrough,
    daily,
    attention,
    topMembers,
    sources,
    sourcesBeforeTagging: current.start < BLCKBOOK_LINKS_TAGGED_FROM,
    coverage,
    notes,
  };
}

function formatDay(isoDay: string): string {
  return new Date(`${isoDay}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
