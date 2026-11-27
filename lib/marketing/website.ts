import 'server-only';
import { getEnv } from '../env';
import { channelMultiIfHogQL } from '../classify';
import { BOT_FILTER_SQL, runHogQL } from '../posthog';
import type { Period } from '../types';
import { compared, londonToday, type Compared } from './period';
import { buildDailyPoints, type DailyPoint } from './daily';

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
  const list = (raw: string | undefined, fallback: string[]) =>
    raw ? raw.split(',').map((x) => x.trim()).filter(Boolean) : fallback;
  return {
    joinPathPattern: e.WEBSITE_JOIN_PATTERN ?? '^/join/?$',
    joinHosts: list(e.WEBSITE_JOIN_HOSTS, ['join.blckbx.co.uk']),
    checkoutButtonTexts: list(e.WEBSITE_CHECKOUT_BUTTON_TEXTS, ['Continue to checkout', 'Start my application', 'Pay now']),
    paidPathPattern: e.WEBSITE_PAID_PATTERN ?? '(^|/)payment-successful/?$',
    enquiryPathPattern: e.WEBSITE_ENQUIRY_PATTERN ?? '(^|/)thank-you/?$',
    faqElementClass: e.WEBSITE_FAQ_CLASS ?? 'faq-toggle',
    /** The new website went live on this day; earlier figures come from the old site. */
    launchDate: /^\d{4}-\d{2}-\d{2}$/.test(e.WEBSITE_LAUNCH_DATE ?? '') ? (e.WEBSITE_LAUNCH_DATE as string) : '2026-11-27',
  };
}

export const WEBSITE_DAILY_KEYS = ['visitors', 'members', 'enquiries'] as const;
export type WebsiteDailyKey = (typeof WEBSITE_DAILY_KEYS)[number];

export type WebsiteReport =
  | { connected: false; reason: string }
  | {
      connected: true;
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
      /** First day the website project has data for. */
      dataSince: string | null;
      /** The day the new website went live. */
      launchDate: string;
      notes: string[];
    };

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

/** People reaching the paid or enquiry page, per UK calendar month. */
export async function getWebsiteMonthly(metric: 'members' | 'enquiries', start: string, end: string): Promise<Map<string, number>> {
  const env = getEnv();
  const cfg = websiteConfig();
  const { results } = await runHogQL(
    `SELECT formatDateTime(toStartOfMonth(toTimeZone(timestamp, 'Europe/London')), '%Y-%m') AS month,
       uniq(person_id) AS people
     FROM events
     WHERE event = '$pageview' AND match(${PATH}, {pattern}) AND ${ON_SITE} AND ${BOT_FILTER_SQL}
       AND toDate(toTimeZone(timestamp, 'Europe/London')) >= toDate({start})
       AND toDate(toTimeZone(timestamp, 'Europe/London')) <= toDate({end})
     GROUP BY month`,
    { pattern: metric === 'members' ? cfg.paidPathPattern : cfg.enquiryPathPattern, start, end, hosts: env.websiteHosts }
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
  const values = {
    cs: `${current.start} 00:00:00`,
    ce: `${current.end} 23:59:59`,
    ps: `${previous.start} 00:00:00`,
    pe: `${previous.end} 23:59:59`,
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
       AND timestamp >= toDateTime({ps}) AND timestamp <= toDateTime({ce})`,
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
       AND $start_timestamp >= toDateTime({ps}) AND $start_timestamp <= toDateTime({ce})`,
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
  const daily = buildDailyPoints(current, WEBSITE_DAILY_KEYS, dailyMap, dataSince, today);
  const r = s.results[0] ?? [];
  const pair = (i: number) => compared(num(r[i]), num(r[i + 1]));
  const dRow = d?.results[0] ?? [];

  const notes: string[] = [];
  const topFaqs = (f?.results ?? [])
    .filter((row) => row[0])
    .map((row) => ({ question: String(row[0]), opens: num(row[1]) }));
  if (previous.start < cfg.launchDate) {
    notes.push(
      `The new website went live on ${new Date(`${cfg.launchDate}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. ` +
        'Earlier figures come from the old site, where joining happened in a pop-up on the home page, so the joining-page figure is not like for like.'
    );
  }
  notes.push('Includes the employer joining pages on join.blckbx.co.uk. New members are people who reached a payment-successful page.');
  notes.push('Sources are where each person first found us. Visitors who block cookies are not counted.');

  return {
    connected: true,
    visitors: pair(0),
    newMembers: pair(2),
    enquiries: pair(4),
    visitedJoinPage: pair(6),
    clickedToPay: pair(8),
    avgVisitSeconds: compared(
      dRow[0] == null ? null : Math.round(num(dRow[0])),
      dRow[1] == null ? null : Math.round(num(dRow[1]))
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
    dataSince,
    launchDate: cfg.launchDate,
    notes,
  };
}
