import 'server-only';
import { getEnv } from '../env';
import { channelMultiIfHogQL } from '../classify';
import { BOT_FILTER_SQL, runHogQL } from '../posthog';
import type { Period } from '../types';
import { compared, type Compared } from './period';

/**
 * The BlckBx website (blckbx.co.uk) from its PostHog project. Sign-ups are
 * measured from pages the website already has, so no new tracking is needed:
 *   /join/                 → started joining (the "pay" step)
 *   "Continue to checkout" → clicked through to Stripe to pay
 *   /payment-successful/   → paid: a new member
 *   /thank-you/            → an enquiry or call request was sent
 */
export function websiteConfig() {
  const e = process.env;
  return {
    joinPath: e.WEBSITE_JOIN_PATH ?? '/join/',
    checkoutButtonText: e.WEBSITE_CHECKOUT_BUTTON_TEXT ?? 'Continue to checkout',
    paidPath: e.WEBSITE_PAID_PATH ?? '/payment-successful/',
    enquiryPath: e.WEBSITE_ENQUIRY_PATH ?? '/thank-you/',
    faqEvent: e.WEBSITE_FAQ_EVENT ?? 'faq_opened',
  };
}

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
      topFaqs: { question: string; opens: number }[];
      notes: string[];
    };

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

const CUR = 'timestamp >= toDateTime({cs}) AND timestamp <= toDateTime({ce})';
const PREV = 'timestamp >= toDateTime({ps}) AND timestamp <= toDateTime({pe})';
const PATH = "coalesce(properties.$pathname, '')";
const ON_SITE = 'properties.$host IN {hosts}';

/** Channel from the person's first ever visit, so a sign-up is credited to what brought them. */
export function firstTouchChannelSql(): string {
  const env = getEnv();
  return channelMultiIfHogQL({
    aiReferrerDomains: env.aiReferrerDomains,
    searchEngineDomains: env.searchEngineDomains,
    socialDomains: env.socialDomains,
  })
    .replaceAll('properties.$referring_domain', 'person.properties.$initial_referring_domain')
    .replaceAll('properties.utm_source', 'person.properties.$initial_utm_source')
    .replaceAll('properties.utm_medium', 'person.properties.$initial_utm_medium');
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
     WHERE event = '$pageview' AND ${PATH} = {path} AND ${ON_SITE} AND ${BOT_FILTER_SQL}
       AND toDate(toTimeZone(timestamp, 'Europe/London')) >= toDate({start})
       AND toDate(toTimeZone(timestamp, 'Europe/London')) <= toDate({end})
     GROUP BY month`,
    { path: metric === 'members' ? cfg.paidPath : cfg.enquiryPath, start, end, hosts: env.websiteHosts }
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
    join: cfg.joinPath,
    paid: cfg.paidPath,
    enquiry: cfg.enquiryPath,
    checkout: cfg.checkoutButtonText,
    blog: env.blogPathPrefix,
    blogHosts: env.blogHosts,
    faq: cfg.faqEvent,
  };

  const metric = (cond: string) =>
    `uniqIf(person_id, (${cond}) AND ${CUR}), uniqIf(person_id, (${cond}) AND ${PREV})`;
  const pageview = (pathVar: string) => `event = '$pageview' AND ${PATH} = {${pathVar}}`;
  const checkoutClick = `event = '$autocapture' AND properties.$el_text = {checkout}`;

  const summary = runHogQL(
    `SELECT
       ${metric("event = '$pageview'")},
       ${metric(pageview('paid'))},
       ${metric(pageview('enquiry'))},
       ${metric(pageview('join'))},
       ${metric(checkoutClick)}
     FROM events
     WHERE ${ON_SITE} AND ${BOT_FILTER_SQL}
       AND timestamp >= toDateTime({ps}) AND timestamp <= toDateTime({ce})`,
    values
  );

  const channel = firstTouchChannelSql();
  const sources = runHogQL(
    `SELECT ${channel} AS source,
       uniqIf(person_id, event = '$pageview') AS visitors,
       uniqIf(person_id, ${pageview('paid')}) AS members,
       uniqIf(person_id, ${pageview('enquiry')}) AS enquiries
     FROM events
     WHERE ${ON_SITE} AND ${BOT_FILTER_SQL} AND ${CUR}
     GROUP BY source ORDER BY members DESC, visitors DESC`,
    values
  );

  const blog = runHogQL(
    `SELECT ${PATH} AS path, any(properties.$title) AS title, uniq(person_id) AS readers, count() AS views
     FROM events
     WHERE event = '$pageview' AND ${BOT_FILTER_SQL} AND ${CUR}
       AND (properties.$host IN {blogHosts} OR (${ON_SITE} AND startsWith(${PATH}, {blog}) AND ${PATH} != {blog}))
     GROUP BY path ORDER BY readers DESC LIMIT 5`,
    values
  );

  const faqs = runHogQL(
    `SELECT coalesce(toString(properties.question), properties.$el_text) AS q, count() AS opens
     FROM events
     WHERE event = {faq} AND ${ON_SITE} AND ${CUR}
     GROUP BY q ORDER BY opens DESC LIMIT 5`,
    values
  );

  // Average time per visit, from PostHog's sessions table (visits with at least one page view).
  const duration = runHogQL(
    `SELECT
       avgIf($session_duration, $start_timestamp >= toDateTime({cs}) AND $start_timestamp <= toDateTime({ce})),
       avgIf($session_duration, $start_timestamp >= toDateTime({ps}) AND $start_timestamp <= toDateTime({pe}))
     FROM sessions
     WHERE $pageview_count > 0 AND $start_timestamp >= toDateTime({ps}) AND $start_timestamp <= toDateTime({ce})`,
    values
  ).catch(() => null);

  const [s, src, b, f, d] = await Promise.all([summary, sources, blog, faqs.catch(() => null), duration]);
  const r = s.results[0] ?? [];
  const pair = (i: number) => compared(num(r[i]), num(r[i + 1]));
  const dRow = d?.results[0] ?? [];

  const notes: string[] = [];
  const topFaqs = (f?.results ?? [])
    .filter((row) => row[0])
    .map((row) => ({ question: String(row[0]), opens: num(row[1]) }));
  if (!topFaqs.length) notes.push('FAQ clicks are not tracked on the website yet.');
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
      title: typeof row[1] === 'string' ? row[1].replace(/\s*[|–-]\s*BlckBx.*$/i, '') : null,
      readers: num(row[2]),
      views: num(row[3]),
    })),
    topFaqs,
    notes,
  };
}
