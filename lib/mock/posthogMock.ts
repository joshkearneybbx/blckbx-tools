import type {
  AiReferralsResult,
  Channel,
  ChannelRow,
  FunnelResult,
  KpiPoint,
} from '../types';
import type { Period } from '../types';
import { mockGscDaily } from './gscMock';
import { seededUnit, jitter } from './rng';

/** Channel weights for synthetic sessions (first-match rules produce this mix). */
const CHANNEL_WEIGHTS: Record<Channel, number> = {
  Direct: 0.34,
  'Organic search': 0.28,
  Referral: 0.12,
  Social: 0.08,
  Paid: 0.07,
  Email: 0.06,
  'AI assistants': 0.05,
};

const DAY_MS = 86_400_000;

function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`).getTime();
  const endMs = new Date(`${end}T00:00:00Z`).getTime();
  for (let t = cursor; t <= endMs; t += DAY_MS) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

function gscClicksByDate(start: string, end: string): Map<string, number> {
  return new Map(mockGscDaily(start, end).map((r) => [r.date, r.clicks]));
}

export function mockDailyVisitors(start: string, end: string): { date: string; value: number }[] {
  const clicks = gscClicksByDate(start, end);
  return daysBetween(start, end).map((date) => {
    const c = clicks.get(date) ?? 0;
    const weekend = [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()) ? 0.82 : 1;
    return {
      date,
      value: Math.round((55 + c * 5) * weekend * jitter(`visitors|${date}`, 0.18)),
    };
  });
}

export function mockDailySignups(start: string, end: string): { date: string; value: number }[] {
  return mockDailyVisitors(start, end).map((d) => ({
    date: d.date,
    value: Math.round(d.value * (0.022 + seededUnit(`signups|${d.date}`) * 0.03)),
  }));
}

function channelShare(channel: Channel, windowKey: string): number {
  return CHANNEL_WEIGHTS[channel] * jitter(`${channel}|${windowKey}`, 0.12);
}

export function mockPosthogKpis(
  current: Period,
  previous: Period,
  channel?: Channel | null
) {
  const mk = (p: Period) => {
    const scale = channel ? channelShare(channel, `${p.start}|${p.end}`) : 1;
    const visitors = mockDailyVisitors(p.start, p.end).map((d) => ({
      ...d,
      value: Math.round(d.value * scale),
    }));
    const signups = mockDailySignups(p.start, p.end).map((d) => ({
      ...d,
      value: Math.round(d.value * (channel ? scale * 1.1 : 1)),
    }));
    const sum = (a: { value: number }[]) => a.reduce((s, x) => s + x.value, 0);
    const v = sum(visitors);
    const s = sum(signups);
    return {
      visitors: v,
      signups: s,
      conversion: v > 0 ? s / v : 0,
      spark: { visitors, signups } as { visitors: KpiPoint['spark']; signups: KpiPoint['spark'] },
    };
  };
  return { current: mk(current), previous: mk(previous) };
}

export function mockPosthogTraffic(current: Period, channel?: Channel | null) {
  const scale = channel ? channelShare(channel, `${current.start}|${current.end}`) : 1;
  return mockDailyVisitors(current.start, current.end).map((d) => ({
    date: d.date,
    visitors: Math.round(d.value * scale),
  }));
}

export function mockChannels(current: Period, previous: Period): ChannelRow[] {
  const pageviewsNow = mockDailyVisitors(current.start, current.end).reduce((s, d) => s + d.value, 0) * 1.35;
  const pageviewsPrev =
    mockDailyVisitors(previous.start, previous.end).reduce((s, d) => s + d.value, 0) * 1.35;
  return (Object.keys(CHANNEL_WEIGHTS) as Channel[]).map((channel) => ({
    channel,
    pageviews: Math.round(pageviewsNow * channelShare(channel, `${current.start}|${current.end}`)),
    previousPageviews: Math.round(pageviewsPrev * channelShare(channel, `${previous.start}|${previous.end}`)),
  }));
}

export function mockFunnel(current: Period, previous: Period): {
  current: FunnelResult;
  previous: FunnelResult;
} {
  const build = (p: Period) => {
    const landed = Math.round(
      mockDailyVisitors(p.start, p.end).reduce((s, d) => s + d.value, 0) * 1.2
    );
    const signups = mockDailySignups(p.start, p.end).reduce((s, d) => s + d.value, 0);
    const started = Math.round(Math.max(signups * 1.9, landed * 0.06) * jitter(`f3|${p.start}`, 0.12));
    const pricing = Math.round(Math.max(started * 2.6, landed * 0.18) * jitter(`f2|${p.start}`, 0.12));
    const counts = [landed, pricing, started, signups];
    const names = ['Landed', 'Viewed pricing', 'Started signup', 'Converted'];
    const steps = counts.map((count, i) => ({
      step: names[i],
      count,
      conversionFromPrev: i === 0 ? null : (counts[i - 1] > 0 ? count / counts[i - 1] : 0),
    }));
    let largestDrop: FunnelResult['largestDrop'] = null;
    for (let i = 1; i < counts.length; i++) {
      const dropPoints = counts[i - 1] > 0 ? (1 - counts[i] / counts[i - 1]) * 100 : 0;
      if (!largestDrop || dropPoints > largestDrop.dropPoints) {
        largestDrop = { from: names[i - 1], to: names[i], dropPoints };
      }
    }
    return { steps, largestDrop };
  };
  const cur = build(current);
  const prev = build(previous);
  return {
    current: cur,
    previous: { ...prev, largestDrop: prev.largestDrop },
  };
}

const ASSISTANT_SHARES: [string, number][] = [
  ['ChatGPT', 0.42],
  ['Perplexity', 0.24],
  ['Claude', 0.15],
  ['Gemini', 0.09],
  ['Copilot', 0.04],
  ['Other AI', 0.06],
];

export function mockAiReferrals(
  current: Period,
  previous: Period
): { current: AiReferralsResult; previous: AiReferralsResult } {
  return { current: mockAiWindow(current), previous: mockAiWindow(previous) };
}

function mockAiWindow(current: Period): AiReferralsResult {
  const aiDaily = (p: Period) =>
    mockDailyVisitors(p.start, p.end).map((d) => ({
      date: d.date,
      visitors: Math.round(d.value * (0.03 + seededUnit(`ai|${d.date}`) * 0.05)),
    }));
  const cur = aiDaily(current);
  const visitors = cur.reduce((s, d) => s + d.visitors, 0);
  const signups = Math.round(visitors * (0.02 + seededUnit(`aiSignups|${current.start}`) * 0.03));

  const byAssistant = ASSISTANT_SHARES.map(([assistant, share]) => ({
    assistant,
    visitors: Math.round(visitors * share * jitter(`${assistant}|${current.start}`, 0.15)),
  }));

  const landingSeeds = [
    '/',
    '/blog/27-life-admin-tasks-that-eat-up-your-day-and-how-to-tackle-them/',
    '/blog/10-tasks-you-should-delegate-to-a-personal-assistant/',
    '/services/',
    '/blog/the-concierge-will-see-you-never-the-workplace-perk-nobody-uses/',
  ];
  const topLandingPages = landingSeeds.map((path, i) => ({
    path,
    visitors: Math.max(1, Math.round(visitors * (0.22 - i * 0.035) * jitter(`aiL|${path}`, 0.3))),
    signups: i === 0 ? signups : Math.round(signups * (0.2 - i * 0.03)),
  }));

  return {
    visitors,
    signups,
    conversion: visitors > 0 ? signups / visitors : 0,
    byAssistant,
    topLandingPages,
    trend: cur.map((d) => ({ date: d.date, visitors: d.visitors })),
  };
}

export interface MockBlogPosthogRow {
  path: string;
  pageviews: number;
  readers: number;
  avgTimeOnPageSeconds: number | null;
  signupsFromReaders: number;
}

export function mockBlogPosthogRows(
  blogPaths: string[],
  current: Period,
  channel?: Channel | null
): MockBlogPosthogRow[] {
  const scale = channel ? channelShare(channel, `${current.start}|${current.end}`) : 1;
  return blogPaths.map((path) => {
    const base = 20 + seededUnit(`blog|${path}`) * 260;
    const pageviews = Math.round(base * scale * jitter(`blogpv|${path}|${current.start}`, 0.2));
    const readers = Math.round(pageviews * (0.6 + seededUnit(`readers|${path}`) * 0.25));
    const hasPageleave = seededUnit(`ple|${path}`) > 0.15;
    return {
      path,
      pageviews,
      readers,
      avgTimeOnPageSeconds: hasPageleave
        ? Math.round(35 + seededUnit(`time|${path}`) * 150)
        : null,
      signupsFromReaders: Math.round(readers * (0.005 + seededUnit(`bsu|${path}`) * 0.05)),
    };
  });
}

export function mockSignupsTotal(current: Period): number {
  return mockDailySignups(current.start, current.end).reduce((s, d) => s + d.value, 0);
}

/** Deterministic publish dates spread over the past 18 months (mock only). */
export function mockPublishDate(path: string): string {
  const daysAgo = 15 + Math.floor(seededUnit(`pub|${path}`) * 530);
  return new Date(Date.now() - daysAgo * DAY_MS).toISOString().slice(0, 10);
}
