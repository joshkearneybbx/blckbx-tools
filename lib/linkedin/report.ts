import 'server-only';
import { compared, formatRange, type Compared, type MarketingPeriod } from '../marketing/period';
import type { Period } from '../types';
import { postHeadline, tidyPlace } from './parse';
import { readAudience, readDays, readFollowerTotal, readPosts, readUploads } from './store';
import { coverageFor, daysBetween, type Coverage } from './windows';

type DayRow = Awaited<ReturnType<typeof readDays>>[number];

export const LINKEDIN_DAILY_KEYS = ['impressions', 'engagements', 'newFollowers', 'pageViews'] as const;
export type LinkedinDailyKey = (typeof LINKEDIN_DAILY_KEYS)[number];

export interface LinkedinGroup<M> {
  coverage: Coverage;
  /** \"7–23 November 2026\" when the figures don't cover the whole chosen period. */
  coverageText: string | null;
  metrics: M | null;
}

export interface LinkedinPostSummary {
  link: string;
  headline: string;
  postedBy: string | null;
  createdDay: string;
  impressions: number | null;
  engagements: number;
  engagementRate: number | null;
  likes: number;
  comments: number;
  reposts: number;
  clicks: number;
  asOf: string;
}

export interface LinkedinReport {
  connected: true;
  hasData: boolean;
  dataThrough: string | null;
  lastUploadAt: string | null;
  uploads: { kind: string; fileName: string; start: string; end: string; uploadedAt: string; days: number; replaced: number }[];
  content: LinkedinGroup<{
    impressions: Compared;
    clicks: Compared;
    reactions: Compared;
    comments: Compared;
    reposts: Compared;
    engagements: Compared;
    engagementRate: { value: number | null; previous: number | null };
  }>;
  followers: LinkedinGroup<{ newFollowers: Compared }>;
  visitors: LinkedinGroup<{ pageViews: Compared; uniqueVisitors: Compared }>;
  /** Typed in by staff; LinkedIn's export doesn't include it. */
  followerTotal: { value: number; day: string } | null;
  daily: { date: string; short: string; complete: boolean; values: Record<LinkedinDailyKey, number | null> }[];
  posts: LinkedinPostSummary[];
  postsInPeriod: number;
  audience: { asOf: string | null; groups: { dimension: string; title: string; rows: { name: string; people: number }[] }[] };
}

const n = (v: number | null | undefined) => v ?? 0;
const engagementsOf = (d: DayRow) => n(d.clicks) + n(d.reactions) + n(d.comments) + n(d.reposts);

function sumWhere(rows: DayRow[], p: Period | null, pick: (d: DayRow) => number | null): number | null {
  if (!p) return null;
  let total = 0;
  for (const d of rows) if (d.day >= p.start && d.day <= p.end) total += n(pick(d));
  return total;
}

function group<M>(
  rows: DayRow[],
  period: MarketingPeriod,
  has: (d: DayRow) => boolean,
  build: (cur: Period, prev: Period | null) => M
): LinkedinGroup<M> {
  const coverage = coverageFor(period, new Set(rows.filter(has).map((d) => d.day)));
  return {
    coverage,
    coverageText: coverage.current && !coverage.complete ? formatRange(coverage.current) : null,
    metrics: coverage.current ? build(coverage.current, coverage.previous) : null,
  };
}

const AUDIENCE_TITLES: Record<string, string> = {
  location: 'Where followers are',
  industry: 'Industries',
  job_function: 'Job functions',
  seniority: 'Seniority',
};

function shortDay(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  return `${d.getUTCDate()} ${d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}`;
}

export async function getLinkedinReport(period: MarketingPeriod): Promise<LinkedinReport> {
  const from = period.previous.start < period.current.start ? period.previous.start : period.current.start;
  const [rows, posts, audienceRows, uploads, total] = await Promise.all([
    readDays(from, period.current.end),
    readPosts(period.current.start, period.current.end),
    readAudience('followers'),
    readUploads(8),
    // The latest total, shown with the date it was entered (it's a single number, not a period figure).
    readFollowerTotal('9999-12-31'),
  ]);

  const sum = (p: Period | null, pick: (d: DayRow) => number | null) => sumWhere(rows, p, pick);

  const content = group(rows, period, (d) => d.impressions !== null, (cur, prev) => {
    const c = (pick: (d: DayRow) => number | null) => compared(sum(cur, pick), sum(prev, pick));
    const impressions = c((d) => d.impressions);
    const engagements = c((d) => (d.impressions === null ? null : engagementsOf(d)));
    const rate = (e: number | null, i: number | null) => (e !== null && i ? e / i : null);
    return {
      impressions,
      clicks: c((d) => d.clicks),
      reactions: c((d) => d.reactions),
      comments: c((d) => d.comments),
      reposts: c((d) => d.reposts),
      engagements,
      engagementRate: { value: rate(engagements.value, impressions.value), previous: rate(engagements.previous, impressions.previous) },
    };
  });

  const followers = group(rows, period, (d) => d.newFollowers !== null, (cur, prev) => ({
    newFollowers: compared(sum(cur, (d) => d.newFollowers), sum(prev, (d) => d.newFollowers)),
  }));

  const visitors = group(rows, period, (d) => d.pageViews !== null, (cur, prev) => ({
    pageViews: compared(sum(cur, (d) => d.pageViews), sum(prev, (d) => d.pageViews)),
    uniqueVisitors: compared(sum(cur, (d) => d.uniqueVisitors), sum(prev, (d) => d.uniqueVisitors)),
  }));

  const byDay = new Map(rows.map((d) => [d.day, d]));
  const daily = daysBetween(period.current).map((day) => {
    const d = byDay.get(day);
    return {
      date: day,
      short: shortDay(day),
      complete: true,
      values: {
        impressions: d?.impressions ?? null,
        engagements: d && d.impressions !== null ? engagementsOf(d) : null,
        newFollowers: d?.newFollowers ?? null,
        pageViews: d?.pageViews ?? null,
      },
    };
  });

  const summaries: LinkedinPostSummary[] = posts
    .map((p) => {
      const engagements = n(p.likes) + n(p.comments) + n(p.reposts) + n(p.clicks);
      return {
        link: p.link,
        headline: postHeadline(p.title),
        postedBy: p.postedBy,
        createdDay: p.createdDay,
        impressions: p.impressions,
        engagements,
        engagementRate: p.impressions ? engagements / p.impressions : null,
        likes: n(p.likes),
        comments: n(p.comments),
        reposts: n(p.reposts),
        clicks: n(p.clicks),
        asOf: p.asOf,
      };
    })
    .sort((a, b) => b.engagements - a.engagements || n(b.impressions) - n(a.impressions));

  const audienceGroups = Object.entries(AUDIENCE_TITLES)
    .map(([dimension, title]) => ({
      dimension,
      title,
      rows: audienceRows
        .filter((a) => a.dimension === dimension)
        .sort((a, b) => b.value - a.value)
        .slice(0, 5)
        .map((a) => ({ name: dimension === 'location' ? tidyPlace(a.name) : a.name, people: a.value })),
    }))
    .filter((g) => g.rows.length);
  const followerUpload = uploads.find((u) => u.kind === 'followers');

  const allDays = rows.map((d) => d.day);
  return {
    connected: true,
    hasData: uploads.length > 0,
    dataThrough: allDays.length ? allDays[allDays.length - 1] : null,
    lastUploadAt: uploads[0]?.uploadedAt.toISOString() ?? null,
    uploads: uploads.map((u) => ({
      kind: u.kind,
      fileName: u.fileName,
      start: u.coverageStart,
      end: u.coverageEnd,
      uploadedAt: u.uploadedAt.toISOString(),
      days: u.daysImported,
      replaced: u.daysReplaced,
    })),
    content,
    followers,
    visitors,
    followerTotal: total ? { value: total.total, day: total.day } : null,
    daily,
    posts: summaries.slice(0, 5),
    postsInPeriod: summaries.length,
    audience: { asOf: followerUpload?.coverageEnd ?? null, groups: audienceGroups },
  };
}
