import 'server-only';
import { getEnv } from './env';
import { compared, type Compared } from './marketing/period';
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
const BLCKBX_LINK = `event = '$autocapture' AND match(elements_chain, 'href="https?://(www\\\\.)?blckbx\\\\.co\\\\.uk')`;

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
  loadFailures: "event = 'catalogue_load_failed'",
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
LIMIT 8`;

/** Most active signed-up members. BlckBook does not send names or emails yet. */
const TOP_MEMBERS = `SELECT person_id,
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
  opens: number;
  openers: number;
  /** Clicks through to the shop's website. */
  shopClicks: number;
  shopClickers: number;
  saves: number;
}

export interface BlckbookMember {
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
  topMembers: BlckbookMember[];
  notes: string[];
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
  const [summaryRows, giftRows, shelfRows, memberRows] = await Promise.all([
    hogql(buildSummaryQuery(), values),
    hogql(TOP_GIFTS, values),
    hogql(TOP_SHELVES, values),
    hogql(TOP_MEMBERS, values),
  ]);

  const names = [...Object.keys(SUMMARY_METRICS), ...Object.keys(COUNT_METRICS)].flatMap((k) => [k, `${k}_prev`]);
  const row = summaryRows[0] ?? [];
  const s = Object.fromEntries(names.map((k, i) => [k, num(row[i])])) as Record<string, number>;
  const c = (k: string) => compared(s[k], s[`${k}_prev`]);

  const topGifts: BlckbookGift[] = giftRows.map((r) => ({
    id: String(r[0]),
    name: typeof r[1] === 'string' && r[1] ? r[1] : null,
    opens: num(r[2]),
    openers: num(r[3]),
    shopClicks: num(r[4]),
    shopClickers: num(r[5]),
    saves: num(r[6]),
  }));

  const kinds: Record<string, 'Shelf' | 'Category' | 'Personality'> = {
    shelf_opened: 'Shelf',
    category_opened: 'Category',
    personality_opened: 'Personality',
  };
  const topShelves = shelfRows.map((r) => ({
    kind: kinds[String(r[0])] ?? 'Shelf',
    name: prettyScope(String(r[1])),
    people: num(r[2]),
  }));

  const topMembers: BlckbookMember[] = memberRows.map((r, i) => {
    const email = typeof r[1] === 'string' ? r[1] : '';
    const name = typeof r[2] === 'string' ? r[2] : '';
    return {
      label: name || email || `Member ${i + 1}`,
      identified: Boolean(name || email),
      opens: num(r[3]),
      saves: num(r[4]),
      shopClicks: num(r[5]),
      activeDays: num(r[6]),
    };
  });

  const notes: string[] = [];
  if (topGifts.length && topGifts.every((g) => !g.name)) {
    notes.push('Gift names are not sent with BlckBook clicks yet, so gifts show as codes.');
  }
  if (topMembers.length && topMembers.every((m) => !m.identified)) {
    notes.push('BlckBook does not share member names with analytics, so top members are numbered.');
  }
  if (s.blckbxClicks === 0 && s.blckbxClicks_prev === 0) {
    notes.push('No clicks from BlckBook to the BlckBx website were recorded in this period.');
  }
  if (s.pageviews > 0 && s.loadFailures / s.pageviews > 0.05) {
    notes.push(
      `Heads up: the gift list failed to load ${s.loadFailures.toLocaleString('en-GB')} times ` +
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
    shopClickThrough: s.openers > 0 ? Math.min(1, s.shoppers / s.openers) : null,
    topGifts,
    topShelves,
    topMembers,
    notes,
  };
}
