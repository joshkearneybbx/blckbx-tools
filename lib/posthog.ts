import 'server-only';
import { getEnv } from './env';
import { getRanges } from './dateRange';
import { channelMultiIfHogQL } from './classify';
import type { Channel, FunnelResult, Period, RangeParam } from './types';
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

/** Generic FunnelsQuery call; falls back to HogQL step counting on failure. */
export async function runFunnelsQuery(
  steps: { name: string; event: string; properties?: unknown[] }[],
  period: Period
): Promise<{ labels: string[]; counts: number[] }> {
  const env = getEnv();
  try {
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
  } catch {
    // Defensive fallback: ordered distinct-person counts per step.
    return funnelViaHogQL(steps, period);
  }
}

async function funnelViaHogQL(
  steps: { name: string; event: string }[],
  period: Period
): Promise<{ labels: string[]; counts: number[] }> {
  const counts: number[] = [];
  const labels: string[] = [];
  for (const step of steps) {
    const { results } = await runHogQL(
      `SELECT uniq(person_id) AS c FROM events
       WHERE event = '${step.event.replace(/'/g, "''")}'
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})`,
      { start: `${period.start} 00:00:00`, end: `${period.end} 23:59:59` }
    );
    counts.push(Number(results[0]?.[0] ?? 0));
    labels.push(step.name);
  }
  return { labels, counts };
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

export async function getPosthogTraffic(range: RangeParam, channel?: Channel | null) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    return {
      current: { daily: mockPosthogTraffic(windows.current, channel) },
      previous: { daily: mockPosthogTraffic(windows.previous, channel) },
      range: { days: range },
    };
  }
  const dailyQuery = (p: Period) =>
    runHogQL(
      channel
        ? channelSubquerySelect(channel, env)
        : `SELECT toDate(timestamp) AS day, uniq(person_id) AS visitors
       FROM events
       WHERE event = '$pageview'
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
       GROUP BY day ORDER BY day`,
      { start: `${p.start} 00:00:00`, end: `${p.end} 23:59:59` }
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
    range: { days: range },
  };
}

export async function getChannels(range: RangeParam) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    return { rows: mockChannels(windows.current, windows.previous), range: { days: range } };
  }
  const multiIf = channelMultiIfHogQL({
    aiReferrerDomains: env.aiReferrerDomains,
    searchEngineDomains: env.searchEngineDomains,
    socialDomains: env.socialDomains,
  });
  const { results } = await runHogQL(
    `SELECT ${multiIf} AS channel,
            countIf(timestamp >= toDateTime({pStart}) AND timestamp < toDateTime({cStart})) AS prev_sessions,
            countIf(timestamp >= toDateTime({cStart})) AS now_sessions
     FROM events
     WHERE event = '$pageview'
       AND timestamp >= toDateTime({pStart})
     GROUP BY channel ORDER BY now_sessions DESC`,
    {
      pStart: `${windows.previous.start} 00:00:00`,
      cStart: `${windows.current.start} 00:00:00`,
    }
  );
  return {
    rows: results.map((r) => ({
      channel: String(r[0]) as Channel,
      sessions: Number(r[2]),
      previousSessions: Number(r[1]),
    })),
    range: { days: range },
  };
}

export async function getFunnel(range: RangeParam) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    const m = mockFunnel(windows.current, windows.previous);
    return { current: m.current, previous: m.previous, range: { days: range } };
  }
  return {
    current: await liveFunnel(windows.current, env.conversionEvent),
    previous: await liveFunnel(windows.previous, env.conversionEvent),
    range: { days: range },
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

export async function getAiReferrals(range: RangeParam) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog) {
    const m = mockAiReferrals(windows.current, windows.previous);
    return { current: m.current, previous: m.previous, range: { days: range } };
  }
  return {
    current: await liveAiWindow(windows.current),
    previous: await liveAiWindow(windows.previous),
    range: { days: range },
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
    { start: `${period.start} 00:00:00`, end: `${period.end} 23:59:59` }
  );

  const { results: totals } = await runHogQL(
    `SELECT uniq(person_id) AS visitors,
            countIf(event = {conv}) AS signups
     FROM events
     WHERE (event = '$pageview' AND properties.$referring_domain IN (${domList}))
        OR (event = {conv} AND person_id IN (
              SELECT person_id FROM events
              WHERE event = '$pageview' AND properties.$referring_domain IN (${domList})
                AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})))
       AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})`,
    {
      conv: env.conversionEvent,
      start: `${period.start} 00:00:00`,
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
    { start: `${period.start} 00:00:00`, end: `${period.end} 23:59:59` }
  );

  const { results: trend } = await runHogQL(
    `SELECT toDate(timestamp) AS day, uniq(person_id) AS visitors
     FROM events
     WHERE event = '$pageview'
       AND properties.$referring_domain IN (${domList})
       AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
     GROUP BY day ORDER BY day`,
    { start: `${period.start} 00:00:00`, end: `${period.end} 23:59:59` }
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

export async function getPosthogKpis(range: RangeParam, channel?: Channel | null) {
  const env = getEnv();
  const windows = getRanges(range).posthog;
  if (env.mockPosthog)
    return { ...mockPosthogKpis(windows.current, windows.previous, channel), range: { days: range } };

  const dailyQuery = (p: Period) =>
    runHogQL(
      `SELECT toDate(timestamp) AS day,
              uniqIf(person_id, event = '$pageview') AS visitors,
              countIf(event = {conv}) AS signups
       FROM events
       WHERE event IN ('$pageview', {conv})
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
       GROUP BY day ORDER BY day`,
      {
        conv: env.conversionEvent,
        start: `${p.start} 00:00:00`,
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
         countIf(event = {conv} AND timestamp >= toDateTime({cStart}) AND timestamp <= toDateTime({cEnd})) AS s_now,
         uniqIf(person_id, event = '$pageview' AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({pEnd})) AS v_prev,
         countIf(event = {conv} AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({pEnd})) AS s_prev
       FROM events
       WHERE event IN ('$pageview', {conv})
         AND timestamp >= toDateTime({pStart}) AND timestamp <= toDateTime({cEnd})`,
      {
        conv: env.conversionEvent,
        pStart: `${windows.previous.start} 00:00:00`,
        pEnd: `${windows.previous.end} 23:59:59`,
        cStart: `${windows.current.start} 00:00:00`,
        cEnd: `${windows.current.end} 23:59:59`,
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
    range: { days: range },
  };
}

