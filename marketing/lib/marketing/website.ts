import 'server-only';
import { getEnv } from '../env';
import { channelMultiIfHogQL } from '../classify';
import { BOT_FILTER_SQL, runHogQL } from '../posthog';
import type { Period } from '../types';
import { compared, londonToday, type Compared } from './period';
import { buildDailyPoints, type DailyPoint } from './daily';
import { hogTime, launchText, launchWindow, WEBSITE_LAUNCH_AT } from './launch';
import { PARTNER_LINK } from './partnerLinks';

export { hogTime, launchText, launchWindow, type LaunchWindow } from './launch';

/**
 * The BlckBx website from its PostHog project ("Phoenix"): blckbx.co.uk plus the
 * employer joining pages on join.blckbx.co.uk. Everything is measured from pages
 * and clicks the site already records, checked against live data on 27 November 2026:
 *   /join/ or any join.blckbx.co.uk page   → visited a joining page
 *   the last joining-form button          → clicked through to pay (Stripe): "Continue to checkout"
 *                                            on the new site, "Start my application" / "Pay now" before
 *   …/payment-successful                   → paid: a new member (main site or /<employer>/payment-successful)
 *   …/thank-you                            → an enquiry or call request (/thank-you/, /home/thank-you/)
 *   a .faq-toggle button opened            → FAQ opened
 * Paths are matched with patterns, passed as values (never built from user input).
 */
export function websiteConfig() {
  const e = process.env;
  const launchAt = WEBSITE_LAUNCH_AT;
  const list = (raw: string | undefined, fallback: string[]) =>
    raw ? raw.split(',').map((x) => x.trim()).filter(Boolean) : fallback;
  return {
    joinPathPattern: e.WEBSITE_JOIN_PATTERN ?? '^/join/?$',
    joinHosts: list(e.WEBSITE_JOIN_HOSTS, ['join.blckbx.co.uk']),
    checkoutButtonTexts: list(e.WEBSITE_CHECKOUT_BUTTON_TEXTS, ['Continue to checkout', 'Start my application', 'Pay now']),
    paidPathPattern: e.WEBSITE_PAID_PATTERN ?? '(^|/)payment-successful/?$',
    enquiryPathPattern: e.WEBSITE_ENQUIRY_PATTERN ?? '(^|/)thank-you/?$',
    faqElementClass: e.WEBSITE_FAQ_CLASS ?? 'faq-toggle',
    /** The new website went live at this moment (UTC); everything before is the old site. */
    launchAt,
    launchDate: launchAt.slice(0, 10),
  };
}

export const WEBSITE_DAILY_KEYS = ['visitors', 'members', 'enquiries'] as const;
export type WebsiteDailyKey = (typeof WEBSITE_DAILY_KEYS)[number];




export interface WebsiteFigures {
  connected: true;
  beforeLaunch: false;
  /** When the new site went live, and whether this period was cut to start then. */
  launch: { at: string; trimmed: boolean };
  visitors: Compared;
  newMembers: Compared;
  enquiries: Compared;
  visitedJoinPage: Compared;
  clickedToPay: Compared;
  avgVisitSeconds: Compared;
  /** Where people first came from, for visitors and for new members. */
  sources: { source: string; visitors: number; newMembers: number; enquiries: number }[];
  topBlogPosts: { path: string; title: string | null; readers: number; views: number }[];
  /** Different people who opened each FAQ. */
  topFaqs: { question: string; opens: number }[];
  daily: DailyPoint<WebsiteDailyKey>[];
  /** First day the new website has data for. */
  dataSince: string | null;
  notes: string[];
}

export type WebsiteReport =
  | { connected: false; reason: string }
  | { connected: true; beforeLaunch: true; launchAt: string; message: string }
  | WebsiteFigures;

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);



/** /blog/27-life-admin-tasks/ becomes "27 life admin tasks" when a page sent no title. */
export function prettySlug(path: string): string | null {
  const slug = path.replace(/\/+$/, '').split('/').pop() ?? '';
  if (!slug) return null;
  const words = decodeURIComponent(slug).replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const CUR = 'timestamp >= toDateTime({cs}) AND timestamp <= toDateTime({ce})';
const PREV = 'timestamp >= toDateTime({ps}) AND timestamp <= toDateTime({pe})';
const PATH = "coalesce(properties.$pathname, '')";
const ON_SITE = 'properties.$host IN {hosts}';

/**
 * Channel of the visit that brought someone, from the session's entry referrer and UTM
 * tags (this project does not keep first-visit details on each person). Combined per
 * person with the earliest visit in the period.
 */
export function entryChannelSql(): string {
  const env = getEnv();
  return channelMultiIfHogQL({
    aiReferrerDomains: env.aiReferrerDomains,
    searchEngineDomains: env.searchEngineDomains,
    socialDomains: env.socialDomains,
    ownHosts: env.websiteHosts,
    partnerMedium: PARTNER_LINK.medium,
    props: {
      referringDomain: 'properties.$session_entry_referring_domain',
      utmSource: 'properties.$session_entry_utm_source',
      utmMedium: 'properties.$session_entry_utm_medium',
    },
  });
}

let websiteStart: { at: number; value: string | null } | null = null;

/** First day with a website page view, so earlier days and months show as no data, not 0. */
export async function getWebsiteDataStart(): Promise<string | null> {
  if (websiteStart && Date.now() - websiteStart.at < 3_600_000) return websiteStart.value;
  const { results } = await runHogQL(
    // Ignores impossible timestamps (a device with a wrong clock once sent 1978).
    `SELECT toString(toDate(min(timestamp))) FROM events WHERE event = '$pageview' AND properties.$host IN {hosts} AND timestamp >= '2020-01-01'`,
    { hosts: getEnv().websiteHosts }
  );
  const raw = results[0]?.[0];
  const value = typeof raw === 'string' && raw > '2000-01-01' ? raw : null;
  websiteStart = { at: Date.now(), value };
  return value;
}

/** Why the website can't be read yet, or null when it can. */
export function websiteUnavailableReason(): string | null {
  const env = getEnv();
  if (env.mockPosthog || !env.posthog.available || !env.marketingSitePosthogConfirmed) {
    return "The website's analytics aren't connected yet. Ask the tech team to connect them.";
  }
  return null;
}

/** People reaching the paid or enquiry page on the new website, per UK calendar month. */
export async function getWebsiteMonthly(metric: 'members' | 'enquiries', start: string, end: string): Promise<Map<string, number>> {
  const env = getEnv();
  const cfg = websiteConfig();
  const { results } = await runHogQL(
    `SELECT formatDateTime(toStartOfMonth(toTimeZone(timestamp, 'Europe/London')), '%Y-%m') AS month,
       uniq(person_id) AS people
     FROM events
     WHERE event = '$pageview' AND match(${PATH}, {pattern}) AND ${ON_SITE} AND ${BOT_FILTER_SQL}
       AND timestamp >= toDateTime({launch})
       AND toDate(toTimeZone(timestamp, 'Europe/London')) >= toDate({start})
       AND toDate(toTimeZone(timestamp, 'Europe/London')) <= toDate({end})
     GROUP BY month`,
    { pattern: metric === 'members' ? cfg.paidPathPattern : cfg.enquiryPathPattern, start, end, hosts: env.websiteHosts, launch: hogTime(cfg.launchAt) }
  );
  return new Map(results.map((r) => [String(r[0]), num(r[1])]));
}

export async function getWebsiteReport(current: Period, previous: Period): Promise<WebsiteReport> {
  const env = getEnv();
  if (env.mockPosthog || !env.posthog.available) {
    return { connected: false, reason: "The website's analytics aren't connected yet. Ask the tech team to connect them." };
  }
  if (!env.marketingSitePosthogConfirmed) {
    return {
      connected: false,
      reason: "The website's analytics aren't connected yet. Ask the tech team to connect them.",
    };
  }

  const cfg = websiteConfig();
  const win = launchWindow(current, previous, cfg.launchAt);
  if (win.state === 'before') {
    return {
      connected: true,
      beforeLaunch: true,
      launchAt: cfg.launchAt,
      message: `These dates are before the new website went live at ${launchText(cfg.launchAt)}. They belong to the old website.`,
    };
  }
  const values = {
    cs: win.start,
    ce: `${current.end} 23:59:59`,
    ps: `${previous.start} 00:00:00`,
    pe: `${previous.end} 23:59:59`,
    // Read the earlier period only when it is shown. Otherwise it is the old site's
    // traffic, which made the summary query time out in PostHog for no result.
    from: win.compare ? `${previous.start} 00:00:00` : win.start,
    hosts: env.websiteHosts,
    join: cfg.joinPathPattern,
    joinHosts: cfg.joinHosts,
    paid: cfg.paidPathPattern,
    enquiry: cfg.enquiryPathPattern,
    checkout: cfg.checkoutButtonTexts,
    blog: env.blogPathPrefix,
    blogHosts: env.blogHosts,
    faqClass: cfg.faqElementClass,
  };

  const metric = (cond: string) =>
    `uniqIf(person_id, (${cond}) AND ${CUR}), uniqIf(person_id, (${cond}) AND ${PREV})`;
  const pageview = (patternVar: string) => `event = '$pageview' AND match(${PATH}, {${patternVar}})`;
  const joinPage = `event = '$pageview' AND (properties.$host IN {joinHosts} OR match(${PATH}, {join}))`;
  const checkoutClick = `event = '$autocapture' AND properties.$el_text IN {checkout}`;

  const summary = runHogQL(
    `SELECT
       ${metric("event = '$pageview'")},
       ${metric(pageview('paid'))},
       ${metric(pageview('enquiry'))},
       ${metric(joinPage)},
       ${metric(checkoutClick)}
     FROM events
     WHERE ${ON_SITE} AND ${BOT_FILTER_SQL}
       AND timestamp >= toDateTime({from}) AND timestamp <= toDateTime({ce})`,
    values
  );

  const channel = entryChannelSql();
  const sources = runHogQL(
    `SELECT source, count() AS visitors, countIf(member) AS members, countIf(enquiry) AS enquiries
     FROM (
       SELECT person_id,
         argMinIf(${channel}, timestamp, event = '$pageview') AS source,
         max(${pageview('paid')}) AS member,
         max(${pageview('enquiry')}) AS enquiry
       FROM events
       WHERE event = '$pageview' AND ${ON_SITE} AND ${BOT_FILTER_SQL} AND ${CUR}
       GROUP BY person_id
     )
     GROUP BY source ORDER BY members DESC, visitors DESC`,
    values
  );

  const blog = runHogQL(
    `SELECT ${PATH} AS path, any(coalesce(properties.$title, properties.title)) AS title, uniq(person_id) AS readers, count() AS views
     FROM events
     WHERE event = '$pageview' AND ${BOT_FILTER_SQL} AND ${CUR}
       AND (properties.$host IN {blogHosts} OR (${ON_SITE} AND startsWith(${PATH}, {blog}) AND ${PATH} != {blog} AND NOT startsWith(${PATH}, concat({blog}, 'category/'))))
     GROUP BY path ORDER BY readers DESC LIMIT 5`,
    values
  );

  // An FAQ is opened when its toggle is clicked while closed (aria-expanded="false").
  const faqs = runHogQL(
    `SELECT properties.$el_text AS q, uniq(person_id) AS people
     FROM events
     WHERE event = '$autocapture' AND ${ON_SITE} AND ${BOT_FILTER_SQL} AND ${CUR}
       AND position(elements_chain, {faqClass}) > 0
       AND position(elements_chain, 'aria-expanded="false"') > 0
       AND notEmpty(coalesce(properties.$el_text, ''))
     GROUP BY q ORDER BY people DESC LIMIT 5`,
    values
  );

  // Average time per visit, from PostHog's sessions table (visits with at least one page view).
  const duration = runHogQL(
    `SELECT
       avgIf($session_duration, $start_timestamp >= toDateTime({cs}) AND $start_timestamp <= toDateTime({ce})),
       avgIf($session_duration, $start_timestamp >= toDateTime({ps}) AND $start_timestamp <= toDateTime({pe}))
     FROM sessions
     WHERE $pageview_count > 0 AND domain($entry_current_url) IN {hosts}
       AND $start_timestamp >= toDateTime({from}) AND $start_timestamp <= toDateTime({ce})`,
    values
  ).catch(() => null);

  const dailyQuery = runHogQL(
    `SELECT toString(toDate(toTimeZone(timestamp, 'Europe/London'))) AS day,
       uniq(person_id) AS visitors,
       uniqIf(person_id, match(${PATH}, {paid})) AS members,
       uniqIf(person_id, match(${PATH}, {enquiry})) AS enquiries
     FROM events
     WHERE event = '$pageview' AND ${ON_SITE} AND ${BOT_FILTER_SQL} AND ${CUR}
     GROUP BY day`,
    values
  );

  const [s, src, b, f, d, dailyRows, dataSince] = await Promise.all([
    summary,
    sources,
    blog,
    faqs.catch(() => null),
    duration,
    dailyQuery,
    getWebsiteDataStart().catch(() => null),
  ]);
  const dailyMap = new Map(
    dailyRows.results.map((row) => [
      String(row[0]),
      Object.fromEntries(WEBSITE_DAILY_KEYS.map((k, i) => [k, num(row[i + 1])])) as Record<WebsiteDailyKey, number>,
    ])
  );
  const today = new Date(londonToday()).toISOString().slice(0, 10);
  const since = dataSince && dataSince > cfg.launchDate ? dataSince : cfg.launchDate;
  // A period cut short at launch charts from launch day, not empty days of the old site.
  const chartPeriod = win.state === 'trimmed' ? { start: cfg.launchDate, end: current.end } : current;
  const daily = buildDailyPoints(chartPeriod, WEBSITE_DAILY_KEYS, dailyMap, since, today);
  const r = s.results[0] ?? [];
  // The earlier period is the old site's unless it also starts after launch.
  const pair = (i: number) => compared(num(r[i]), win.compare ? num(r[i + 1]) : null);
  const dRow = d?.results[0] ?? [];

  const notes: string[] = [];
  const topFaqs = (f?.results ?? [])
    .filter((row) => row[0])
    .map((row) => ({ question: String(row[0]), opens: num(row[1]) }));
  if (win.state === 'trimmed') {
    notes.push(`Figures start when the new website went live, at ${launchText(cfg.launchAt)}. Earlier days in this period were the old website.`);
  }
  if (!win.compare) notes.push('Figures are not compared with an earlier period until there is a full earlier period of the new website.');
  notes.push('Includes the employer joining pages on join.blckbx.co.uk. New members are people who reached a payment-successful page.');
  notes.push('Sources are where each person first found us. Visitors who block cookies are not counted.');

  return {
    connected: true,
    beforeLaunch: false,
    launch: { at: cfg.launchAt, trimmed: win.state === 'trimmed' },
    visitors: pair(0),
    newMembers: pair(2),
    enquiries: pair(4),
    visitedJoinPage: pair(6),
    clickedToPay: pair(8),
    avgVisitSeconds: compared(
      dRow[0] == null ? null : Math.round(num(dRow[0])),
      dRow[1] == null || !win.compare ? null : Math.round(num(dRow[1]))
    ),
    sources: src.results.map((row) => ({
      source: String(row[0]),
      visitors: num(row[1]),
      newMembers: num(row[2]),
      enquiries: num(row[3]),
    })),
    topBlogPosts: b.results.map((row) => ({
      path: String(row[0]),
      title: typeof row[1] === 'string' && row[1].trim() ? row[1].replace(/\s*[|–-]\s*BlckBx.*$/i, '').trim() : prettySlug(String(row[0])),
      readers: num(row[2]),
      views: num(row[3]),
    })),
    topFaqs,
    daily,
    dataSince: since,
    notes,
  };
}

// ---------------------------------------------------------------- old site vs new site

export interface EraFigures {
  /** Calendar days covered (can be part of a day). */
  days: number;
  visitorsPerDay: number | null;
  members: number;
  enquiries: number;
  payClicks: number;
  avgVisitSeconds: number | null;
}

export interface WebsiteEras {
  launchAt: string;
  /** The old site's last 28 days, up to the launch moment. */
  old: EraFigures & { from: string; to: string };
  /** The new site from launch to now. */
  current: EraFigures;
}

/** The old site's last 28 days next to the new site so far, with the same definitions. */
export async function getWebsiteEras(now: number = Date.now()): Promise<WebsiteEras> {
  const env = getEnv();
  const cfg = websiteConfig();
  const launchMs = Date.parse(cfg.launchAt);
  const oldFrom = new Date(launchMs - 28 * 86_400_000).toISOString();
  const values = {
    of: hogTime(oldFrom),
    launch: hogTime(cfg.launchAt),
    hosts: env.websiteHosts,
    paid: cfg.paidPathPattern,
    enquiry: cfg.enquiryPathPattern,
    checkout: cfg.checkoutButtonTexts,
  };
  const era = () => `multiIf(timestamp < toDateTime({launch}), 'old', 'new')`;
  const [events, daily, sessions] = await Promise.all([
    runHogQL(
      `SELECT ${era()} AS era,
         uniqIf(person_id, event = '$pageview' AND match(${PATH}, {paid})),
         uniqIf(person_id, event = '$pageview' AND match(${PATH}, {enquiry})),
         uniqIf(person_id, event = '$autocapture' AND properties.$el_text IN {checkout})
       FROM events
       WHERE ${ON_SITE} AND ${BOT_FILTER_SQL} AND timestamp >= toDateTime({of})
       GROUP BY era`,
      values
    ),
    runHogQL(
      `SELECT era, avg(people) FROM (
         SELECT ${era()} AS era, toDate(timestamp) AS day, uniq(person_id) AS people
         FROM events
         WHERE event = '$pageview' AND ${ON_SITE} AND ${BOT_FILTER_SQL} AND timestamp >= toDateTime({of})
         GROUP BY era, day
       ) GROUP BY era`,
      values
    ),
    runHogQL(
      `SELECT multiIf($start_timestamp < toDateTime({launch}), 'old', 'new') AS era, avg($session_duration)
       FROM sessions
       WHERE $pageview_count > 0 AND domain($entry_current_url) IN {hosts} AND $start_timestamp >= toDateTime({of})
       GROUP BY era`,
      values
    ).catch(() => ({ columns: [], results: [] as unknown[][] })),
  ]);
  const pick = (rows: unknown[][], e: string) => rows.find((r) => r[0] === e) ?? [];
  const figures = (e: 'old' | 'new', days: number): EraFigures => {
    const ev = pick(events.results, e);
    const dv = pick(daily.results, e);
    const sv = pick(sessions.results, e);
    return {
      days,
      visitorsPerDay: dv[1] == null ? null : Math.round(num(dv[1])),
      members: num(ev[1]),
      enquiries: num(ev[2]),
      payClicks: num(ev[3]),
      avgVisitSeconds: sv[1] == null ? null : Math.round(num(sv[1])),
    };
  };
  return {
    launchAt: cfg.launchAt,
    old: { ...figures('old', 28), from: oldFrom, to: cfg.launchAt },
    current: figures('new', Math.max(0, (now - launchMs) / 86_400_000)),
  };
}
