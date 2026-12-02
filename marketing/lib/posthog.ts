import 'server-only';
import { getEnv } from './env';
import { getRanges, rangeInfo, startOf } from './dateRange';
import { channelMultiIfHogQL } from './classify';
import { groupPostcodes, type AreaRow, type PostcodeRow } from './postcodes';
import type { Channel, FunnelResult, Period, RangeInput } from './types';
import {
  mockAiReferrals,
  mockChannels,
  mockFunnel,
  mockPosthogKpis,
  mockPosthogTraffic,
} from './mock/posthogMock';

/**
 * PostHog Query API (HogQL). Every query is built server-side from validated
 * inputs (an enum range, an enum channel) — never from interpolated user text.
 */
export async function runHogQL(
  query: string,
  values: Record<string, unknown> = {}
): Promise<{ columns: string[]; results: unknown[][] }> {
  const env = getEnv();
  if (!env.posthog.personalApiKey || !env.posthog.projectId) {
    throw new Error('PostHog credentials not configured (set POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID)');
  }
  const res = await fetch(`${env.posthog.host}/api/projects/${env.posthog.projectId}/query/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.posthog.personalApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query, values } }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`PostHog query failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = await res.json();
  return { columns: json.columns ?? [], results: json.results ?? [] };
}

/** Funnel counts must preserve ordered sequence semantics; failures stay visible, with no per-step-count fallback. */
export async function runFunnelsQuery(
  steps: { name: string; event: string; properties?: unknown[] }[],
  period: Period
): Promise<{ labels: string[]; counts: number[] }> {
  const env = getEnv();
  const res = await fetch(`${env.posthog.host}/api/projects/${env.posthog.projectId}/query/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.posthog.personalApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: {
        kind: 'FunnelsQuery',
        series: steps.map((s) => ({
          kind: 'EventsNode',
          event: s.event,
          name: s.name,
          properties: s.properties ?? [],
        })),
        dateRange: { date_from: period.start, date_to: period.end },
        funnelsFilter: {
          funnelVizType: 'steps',
          funnelWindowInterval: 7,
          funnelWindowIntervalUnit: 'day',
        },
      },
    }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`FunnelsQuery failed (${res.status})`);
  const json = await res.json();
  const rows: { name?: string; count?: number }[] = json.results ?? [];
  return { labels: rows.map((r) => r.name ?? ''), counts: rows.map((r) => r.count ?? 0) };
}

function channelSubquerySelect(channel: Channel | null | undefined, env = getEnv()): string {
  if (!channel) return '';
  const multiIf = channelMultiIfHogQL({
    aiReferrerDomains: env.aiReferrerDomains,
    searchEngineDomains: env.searchEngineDomains,
    socialDomains: env.socialDomains,
  });
  return `SELECT day, uniq(person_id) AS visitors FROM (
    SELECT person_id, toDate(timestamp) AS day, ${multiIf} AS channel
    FROM events WHERE event = '$pageview'
      AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
  ) WHERE channel = '${channel.replace(/'/g, "''")}' GROUP BY day ORDER BY day`;
}

/** Daily rows zero-filled across the whole period (HogQL omits empty days). */
function zeroFill(rows: [string, number][], p: Period): { date: string; value: number }[] {
  const byDate = new Map(rows);
  const out: { date: string; value: number }[] = [];
  const startMs = Date.parse(`${p.start}T00:00:00Z`);
  const endMs = Date.parse(`${p.end}T00:00:00Z`);
  for (let t = startMs; t <= endMs; t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    out.push({ date, value: byDate.get(date) ?? 0 });
  }
  return out;
}

export async function getPosthogTraffic(range: RangeInput, channel?: Channel | null) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    return {
      current: { daily: mockPosthogTraffic(windows.current, channel) },
      previous: { daily: mockPosthogTraffic(windows.previous, channel) },
      range: rangeInfo(range),
    };
  }
  const dailyQuery = (p: Period) =>
    runHogQL(
      channel
        ? channelSubquerySelect(channel, env)
        : `SELECT toDate(timestamp) AS day, uniq(person_id) AS visitors
       FROM events
       WHERE event = '$pageview'
         AND ${BOT_FILTER_SQL}
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
       GROUP BY day ORDER BY day`,
      { start: startOf(p), end: `${p.end} 23:59:59` }
    );
  const [cur, prev] = await Promise.all([dailyQuery(windows.current), dailyQuery(windows.previous)]);
  const asDaily = (rows: unknown[][], p: Period) =>
    zeroFill(rows.map((r) => [String(r[0]), Number(r[1])] as [string, number]), p).map((d) => ({
      date: d.date,
      visitors: d.value,
    }));
  return {
    current: { daily: asDaily(cur.results, windows.current) },
    previous: { daily: asDaily(prev.results, windows.previous) },
    range: rangeInfo(range),
  };
}

export async function getChannels(range: RangeInput) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    return { rows: mockChannels(windows.current, windows.previous), range: rangeInfo(range) };
  }
  const multiIf = channelMultiIfHogQL({
    aiReferrerDomains: env.aiReferrerDomains,
    searchEngineDomains: env.searchEngineDomains,
    socialDomains: env.socialDomains,
  });
  const { results } = await runHogQL(
    `SELECT ${multiIf} AS channel,
            countIf(timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({pEnd})) AS previous_pageviews,
            countIf(timestamp >= toDateTime({cStart}) AND timestamp <= toDateTime({cEnd})) AS current_pageviews
     FROM events
     WHERE event = '$pageview'
       AND properties.$host IN {hosts} AND ${BOT_FILTER_SQL}
       AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({cEnd})
     GROUP BY channel ORDER BY current_pageviews DESC`,
    {
      pStart: startOf(windows.previous),
      pEnd: `${windows.previous.end} 23:59:59`,
      cStart: startOf(windows.current),
      cEnd: `${windows.current.end} 23:59:59`,
      hosts: getEnv().websiteHosts,
    }
  );
  return {
    rows: results.map((r) => ({
      channel: String(r[0]) as Channel,
      pageviews: Number(r[2]),
      previousPageviews: Number(r[1]),
    })),
    range: rangeInfo(range),
  };
}

export async function getFunnel(range: RangeInput) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    const m = mockFunnel(windows.current, windows.previous);
    return { current: m.current, previous: m.previous, range: rangeInfo(range) };
  }
  if (!env.marketingSitePosthogConfirmed || !env.funnelTrackingConfirmed || !env.conversionTrackingConfirmed) {
    const unavailable: FunnelResult = { steps: [], largestDrop: null, state: 'not_instrumented' };
    return { current: unavailable, previous: unavailable, range: rangeInfo(range) };
  }
  return {
    current: await liveFunnel(windows.current, env.conversionEvent),
    previous: await liveFunnel(windows.previous, env.conversionEvent),
    range: rangeInfo(range),
  };
}

async function liveFunnel(period: Period, conversionEvent: string): Promise<FunnelResult> {
  const { readFunnelConfig } = await import('../funnel.config');
  const cfg = readFunnelConfig();
  const steps = [
    { name: 'Landed', event: '$pageview' },
    { name: 'Viewed pricing', event: '$pageview', properties: pathFilter(cfg.pricingPagePath) },
    { name: 'Started signup', event: '$pageview', properties: pathFilter(cfg.signupStartPath) },
    { name: 'Converted', event: conversionEvent },
  ];
  const { labels, counts } = await runFunnelsQuery(steps, period);
  const out: FunnelResult['steps'] = labels.map((step, i) => ({
    step,
    count: counts[i],
    conversionFromPrev: i === 0 ? null : counts[i - 1] > 0 ? counts[i] / counts[i - 1] : 0,
  }));
  let largestDrop: FunnelResult['largestDrop'] = null;
  for (let i = 1; i < counts.length; i++) {
    const dropPoints = counts[i - 1] > 0 ? (1 - counts[i] / counts[i - 1]) * 100 : 0;
    if (!largestDrop || dropPoints > largestDrop.dropPoints) {
      largestDrop = { from: labels[i - 1], to: labels[i], dropPoints };
    }
  }
  return { steps: out, largestDrop };
}

function pathFilter(path: string): unknown[] {
  return [
    {
      key: '$pathname',
      value: [path],
      operator: 'exact',
      type: 'event',
    },
  ];
}

export async function getAiReferrals(range: RangeInput) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    const m = mockAiReferrals(windows.current, windows.previous);
    return { current: m.current, previous: m.previous, range: rangeInfo(range) };
  }
  return {
    current: await liveAiWindow(windows.current),
    previous: await liveAiWindow(windows.previous),
    range: rangeInfo(range),
  };
}

async function liveAiWindow(period: Period) {
  const env = getEnv();
  const domains = env.aiReferrerDomains;
  const domList = domains.map((d) => `'${d.replace(/'/g, "''")}'`).join(', ');
  const assistantMultiIf = `multiIf(
    position(properties.$referring_domain, 'chatgpt') > 0 OR position(properties.$referring_domain, 'openai') > 0, 'ChatGPT',
    position(properties.$referring_domain, 'claude') > 0, 'Claude',
    position(properties.$referring_domain, 'perplexity') > 0, 'Perplexity',
    position(properties.$referring_domain, 'gemini') > 0, 'Gemini',
    position(properties.$referring_domain, 'copilot') > 0, 'Copilot',
    'Other AI')`;

  const { results: byAssistant } = await runHogQL(
    `SELECT ${assistantMultiIf} AS assistant, uniq(person_id) AS visitors
     FROM events
     WHERE event = '$pageview'
       AND properties.$referring_domain IN (${domList})
       AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
     GROUP BY assistant ORDER BY visitors DESC`,
    { start: startOf(period), end: `${period.end} 23:59:59` }
  );

  const { results: totals } = await runHogQL(
    `SELECT uniq(person_id) AS visitors,
            uniqIf(person_id, event = {conv}) AS signups
     FROM events
     WHERE (event = '$pageview' AND properties.$referring_domain IN (${domList}))
        OR (event = {conv} AND person_id IN (
              SELECT person_id FROM events
              WHERE event = '$pageview' AND properties.$referring_domain IN (${domList})
                AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})))
       AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})`,
    {
      conv: env.conversionEvent,
      start: startOf(period),
      end: `${period.end} 23:59:59`,
    }
  );

  const { results: landing } = await runHogQL(
    `SELECT properties.$pathname AS path, uniq(person_id) AS visitors
     FROM events
     WHERE event = '$pageview'
       AND properties.$referring_domain IN (${domList})
       AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
     GROUP BY path ORDER BY visitors DESC LIMIT 10`,
    { start: startOf(period), end: `${period.end} 23:59:59` }
  );

  const { results: trend } = await runHogQL(
    `SELECT toDate(timestamp) AS day, uniq(person_id) AS visitors
     FROM events
     WHERE event = '$pageview'
       AND properties.$referring_domain IN (${domList})
       AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
     GROUP BY day ORDER BY day`,
    { start: startOf(period), end: `${period.end} 23:59:59` }
  );

  const visitors = Number(totals[0]?.[0] ?? 0);
  const signups = Number(totals[0]?.[1] ?? 0);
  return {
    visitors,
    signups,
    conversion: visitors > 0 ? signups / visitors : 0,
    byAssistant: byAssistant.map((r) => ({ assistant: String(r[0]), visitors: Number(r[1]) })),
    topLandingPages: landing.map((r) => ({ path: String(r[0]), visitors: Number(r[1]), signups: 0 })),
    trend: trend.map((r) => ({ date: String(r[0]), visitors: Number(r[1]) })),
  };
}

export async function getPosthogKpis(range: RangeInput, channel?: Channel | null) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog)
    return { ...mockPosthogKpis(windows.current, windows.previous, channel), range: rangeInfo(range) };

  const dailyQuery = (p: Period) =>
    runHogQL(
      `SELECT toDate(timestamp) AS day,
              uniqIf(person_id, event = '$pageview') AS visitors,
              uniqIf(person_id, event = {conv}) AS signups
       FROM events
       WHERE event IN ('$pageview', {conv})
         AND ${BOT_FILTER_SQL}
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
       GROUP BY day ORDER BY day`,
      {
        conv: env.conversionEvent,
        start: startOf(p),
        end: `${p.end} 23:59:59`,
      }
    );

  const [cur, prev, totals] = await Promise.all([
    dailyQuery(windows.current),
    dailyQuery(windows.previous),
    // Window-level uniques (spec 5.1): summing daily uniques double-counts
    // people who visit on several days.
    runHogQL(
      `SELECT
         uniqIf(person_id, event = '$pageview' AND timestamp >= toDateTime({cStart}) AND timestamp <= toDateTime({cEnd})) AS v_now,
         uniqIf(person_id, event = {conv} AND timestamp >= toDateTime({cStart}) AND timestamp <= toDateTime({cEnd})) AS s_now,
         uniqIf(person_id, event = '$pageview' AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({pEnd})) AS v_prev,
         uniqIf(person_id, event = {conv} AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({pEnd})) AS s_prev
       FROM events
       WHERE event IN ('$pageview', {conv})
         AND properties.$host IN {hosts} AND ${BOT_FILTER_SQL}
         AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({cEnd})`,
      {
        conv: env.conversionEvent,
        pStart: startOf(windows.previous),
        pEnd: `${windows.previous.end} 23:59:59`,
        cStart: startOf(windows.current),
        cEnd: `${windows.current.end} 23:59:59`,
        hosts: getEnv().websiteHosts,
      }
    ),
  ]);

  const shape = (rows: unknown[][], p: Period, t: { v: number; s: number }) => {
    const sparkVisitors = zeroFill(rows.map((r) => [String(r[0]), Number(r[1])]), p);
    const sparkSignups = zeroFill(rows.map((r) => [String(r[0]), Number(r[2])]), p);
    return {
      visitors: t.v,
      signups: t.s,
      conversion: t.v > 0 ? t.s / t.v : 0,
      spark: { visitors: sparkVisitors, signups: sparkSignups },
    };
  };
  const t = totals.results[0] ?? [];
  return {
    current: shape(cur.results, windows.current, { v: Number(t[0] ?? 0), s: Number(t[1] ?? 0) }),
    previous: shape(prev.results, windows.previous, { v: Number(t[2] ?? 0), s: Number(t[3] ?? 0) }),
    range: rangeInfo(range),
  };
}


/** Interaction events defined in the website's docs/analytics-events.md plan. */
export const INTERACTION_EVENTS = [
  { event: 'cta_clicked', label: 'Button clicks (calls to action)' },
  { event: 'booking_opened', label: 'Booking calendar opened' },
  { event: 'plan_selected', label: 'Membership plan chosen' },
  { event: 'join_started', label: 'Join form started' },
  { event: 'join_success_page_viewed', label: 'Reached the payment-success page' },
  { event: 'enquiry_started', label: 'Enquiry form started' },
  { event: 'enquiry_submitted', label: 'Enquiries sent' },
  { event: 'faq_opened', label: 'FAQ questions opened' },
  { event: 'outbound_link_clicked', label: 'Links to other sites clicked' },
] as const;

type NotTracked = { state: 'not_tracked' };

function websiteTracked(env = getEnv()): boolean {
  return env.marketingSitePosthogConfirmed && !env.mockPosthog;
}

function periodValues(range: RangeInput) {
  const w = getRanges(range).posthog;
  // No earlier window (the old website): only read the current one; the "before" counts come out 0 and aren't shown.
  const none = w.previous.end < '2000-01-01';
  return {
    pStart: none ? startOf(w.current) : startOf(w.previous),
    pEnd: none ? '1970-01-01 23:59:59' : `${w.previous.end} 23:59:59`,
    cStart: startOf(w.current),
    cEnd: `${w.current.end} 23:59:59`,
    hosts: getEnv().websiteHosts,
  };
}

/** Most-visited website pages: unique people and button clicks per page. */
export async function getTopPages(range: RangeInput): Promise<
  NotTracked | { state: 'ok'; rows: { path: string; visitors: number; previousVisitors: number; ctaClicks: number }[] }
> {
  if (!websiteTracked()) return { state: 'not_tracked' };
  const { results } = await runHogQL(
    `SELECT path,
            uniqIf(person_id, event = '$pageview' AND timestamp >= toDateTime({cStart})) AS visitors,
            uniqIf(person_id, event = '$pageview' AND timestamp <= toDateTime({pEnd})) AS prev_visitors,
            countIf(event = 'cta_clicked' AND timestamp >= toDateTime({cStart})) AS cta_clicks
     FROM (
       SELECT person_id, event, timestamp,
              if(event = '$pageview', properties.$pathname, properties.page_path) AS path
       FROM events
       WHERE event IN ('$pageview', 'cta_clicked')
         AND properties.$host IN {hosts} AND ${BOT_FILTER_SQL}
         AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({cEnd})
     )
     WHERE path IS NOT NULL
     GROUP BY path ORDER BY visitors DESC LIMIT 100`,
    periodValues(range)
  );
  return {
    state: 'ok',
    rows: results.map((r) => ({
      path: String(r[0]),
      visitors: Number(r[1]),
      previousVisitors: Number(r[2]),
      ctaClicks: Number(r[3]),
    })),
  };
}

/** How often each tracked interaction happened, plus the most-clicked buttons. */
export async function getInteractions(range: RangeInput): Promise<
  | NotTracked
  | {
      state: 'ok';
      events: { event: string; label: string; count: number; previous: number }[];
      topCtas: { ctaId: string; location: string; clicks: number }[];
    }
> {
  if (!websiteTracked()) return { state: 'not_tracked' };
  const values = periodValues(range);
  const names = INTERACTION_EVENTS.map((e) => e.event);
  const [counts, ctas] = await Promise.all([
    runHogQL(
      `SELECT event,
              countIf(timestamp >= toDateTime({cStart})) AS current,
              countIf(timestamp <= toDateTime({pEnd})) AS previous
       FROM events
       WHERE event IN {names}
         AND properties.$host IN {hosts} AND ${BOT_FILTER_SQL}
         AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({cEnd})
       GROUP BY event`,
      { ...values, names }
    ),
    runHogQL(
      `SELECT properties.cta_id AS cta, properties.location AS location, count() AS clicks
       FROM events
       WHERE event = 'cta_clicked'
         AND timestamp >= toDateTime({cStart}) AND timestamp <= toDateTime({cEnd})
       GROUP BY cta, location ORDER BY clicks DESC LIMIT 15`,
      values
    ),
  ]);
  const byEvent = new Map(counts.results.map((r) => [String(r[0]), { current: Number(r[1]), previous: Number(r[2]) }]));
  return {
    state: 'ok',
    events: INTERACTION_EVENTS.map((e) => ({
      event: e.event,
      label: e.label,
      count: byEvent.get(e.event)?.current ?? 0,
      previous: byEvent.get(e.event)?.previous ?? 0,
    })),
    topCtas: ctas.results.map((r) => ({
      ctaId: String(r[0] ?? 'unlabelled'),
      location: String(r[1] ?? ''),
      clicks: Number(r[2]),
    })),
  };
}

/**
 * Excludes likely bots and non-browser traffic so "visitors" means people.
 * Signals verified against this project's events: `$raw_user_agent` and `$lib`
 * are populated; `$virt_is_bot` is honoured when PostHog sets it. ClickHouse
 * needs coalesce here because a missing property is NULL, which would make a
 * plain NOT IN filter drop real visitors.
 */
/**
 * Removes bots and test traffic. The last two lines catch Google PageSpeed Insights / Lighthouse
 * speed tests, which no longer say Lighthouse in their browser details: they always emulate a
 * Moto G Power at 412px wide (mobile) or a 1350px window on an 800px screen (desktop).
 * Then an automated scanner seen weekly since September 2026 (71 "visitors" on 30 Nov): a Chrome window
 * exactly the size of a 1920×1080 screen (impossible with a taskbar and browser bar), set to Los Angeles
 * time but coming from UK, Dutch and US data centres. Last, Wagtail editor previews (/admin/…), which
 * are the team, not visitors.
 */
export const BOT_FILTER_SQL = `coalesce(properties.$virt_is_bot, false) = false
      AND coalesce(properties.$lib, 'web') IN ('web', 'js', 'posthog-js')
      AND NOT match(coalesce(properties.$raw_user_agent, ''), '(?i)bot|crawl|spider|headless|python-requests|curl/|wget|ahrefs|semrush|bingbot|googlebot|datadog|lighthouse|pingdom|uptime|monitor')
      AND NOT (position(coalesce(properties.$raw_user_agent, ''), 'moto g power (2022)') > 0 AND coalesce(properties.$viewport_width, 0) = 412)
      AND NOT (coalesce(properties.$screen_width, 0) = 800 AND coalesce(properties.$viewport_width, 0) = 1350)
      AND NOT (coalesce(properties.$screen_width, 0) = 1920 AND coalesce(properties.$viewport_width, 0) = 1920
               AND coalesce(properties.$viewport_height, 0) = 1080 AND coalesce(toString(properties.$timezone), '') = 'America/Los_Angeles')
      AND NOT startsWith(coalesce(properties.$pathname, ''), '/admin/')`;

/** Only the coarse location fields the dashboard uses: country and region. */
export async function getVisitorLocations(range: RangeInput): Promise<
  | { state: 'not_tracked' }
  | {
      state: 'ok';
      rows: { country: string; region: string; visitors: number; previousVisitors: number }[];
    }
> {
  if (!websiteTracked()) return { state: 'not_tracked' };
  const { results } = await runHogQL(
    `SELECT coalesce(properties.$geoip_country_name, 'Unknown') AS country,
            coalesce(properties.$geoip_subdivision_1_name, '') AS region,
            uniqIf(person_id, event = '$pageview' AND timestamp >= toDateTime({cStart})) AS visitors,
            uniqIf(person_id, event = '$pageview' AND timestamp <= toDateTime({pEnd})) AS prev_visitors
     FROM events
     WHERE event = '$pageview'
       AND properties.$host IN {hosts} AND ${BOT_FILTER_SQL}
       AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({cEnd})
     GROUP BY country, region ORDER BY visitors DESC LIMIT 40`,
    periodValues(range)
  );
  return {
    state: 'ok',
    rows: results.map((r) => ({
      country: String(r[0]),
      region: String(r[1]),
      visitors: Number(r[2]),
      previousVisitors: Number(r[3]),
    })),
  };
}

/**
 * Approximate postcodes for partner-coverage analysis, rolled up per area.
 * PostHog derives these from the visitor's network (never from a form), so
 * they are estimates: VPNs, mobile carriers and offices skew them. Latitude
 * and longitude are deliberately not read.
 */
export async function getVisitorPostcodes(range: RangeInput): Promise<
  | { state: 'not_tracked' }
  | { state: 'ok'; rows: PostcodeRow[]; areas: AreaRow[]; districts: ReturnType<typeof groupPostcodes>['districts'] }
> {
  if (!websiteTracked()) return { state: 'not_tracked' };
  const { results } = await runHogQL(
    `SELECT coalesce(properties.$geoip_postal_code, '') AS postcode,
            coalesce(properties.$geoip_city_name, '') AS city,
            coalesce(properties.$geoip_subdivision_1_name, '') AS region,
            coalesce(properties.$geoip_country_name, '') AS country,
            uniqIf(person_id, event = '$pageview' AND timestamp >= toDateTime({cStart})) AS visitors,
            uniqIf(person_id, event = '$pageview' AND timestamp <= toDateTime({pEnd})) AS prev_visitors
     FROM events
     WHERE event = '$pageview'
       AND properties.$host IN {hosts} AND ${BOT_FILTER_SQL}
       AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({cEnd})
     GROUP BY postcode, city, region, country
     ORDER BY visitors DESC LIMIT 300`,
    periodValues(range)
  );
  const rows: PostcodeRow[] = results.map((r) => ({
    postcode: String(r[0] ?? ''),
    city: String(r[1] ?? ''),
    region: String(r[2] ?? ''),
    country: String(r[3] ?? ''),
    visitors: Number(r[4]),
    previousVisitors: Number(r[5]),
  }));
  const grouped = groupPostcodes(rows);
  return { state: 'ok', rows, areas: grouped.areas, districts: grouped.districts };
}
