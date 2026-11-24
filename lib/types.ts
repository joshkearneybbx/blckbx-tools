/** Shared types for the growth dashboard. */

export type RangeParam = 7 | 28 | 90;

export interface Period {
  /** ISO date (UTC), inclusive */
  start: string;
  /** ISO date (UTC), inclusive */
  end: string;
}

export interface RangeWindows {
  days: RangeParam;
  /** PostHog window: now() backwards */
  posthog: { current: Period; previous: Period };
  /** GSC window: ends 2 days ago (data lag) */
  gsc: { current: Period; previous: Period };
}

export type Channel =
  | 'Paid'
  | 'Email'
  | 'AI assistants'
  | 'Organic search'
  | 'Social'
  | 'Referral'
  | 'Direct';

export const CHANNELS: Channel[] = [
  'Paid',
  'Email',
  'AI assistants',
  'Organic search',
  'Social',
  'Referral',
  'Direct',
];

/** Every panel returns current + previous so the UI can show change. */
export interface Periodized<T> {
  current: T;
  previous: T;
  /** Range the data covers, for display */
  range: { days: RangeParam; gscNote?: string };
}

export interface KpiPoint {
  value: number;
  spark: { date: string; value: number }[];
}

export interface KpiRow {
  visitors: KpiPoint;
  signups: KpiPoint;
  conversion: KpiPoint;
  organicClicks: KpiPoint;
}

export interface TrafficPoint {
  date: string;
  visitors: number;
  organicClicks: number | null;
}

export interface QueryRow {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  clicksChange: number | null;
  branded: boolean;
  strikingDistance: boolean;
  lastChange?: { summary: string; result: string | null } | null;
}

export interface ChannelRow {
  channel: Channel;
  /** Pageview events attributed by the current referrer/UTM classifier; not sessions or unique people. */
  pageviews: number;
  previousPageviews: number;
}

export interface FunnelStep {
  step: string;
  count: number;
  /** % continuing from previous step */
  conversionFromPrev: number | null;
}

export interface FunnelResult {
  steps: FunnelStep[];
  largestDrop: { from: string; to: string; dropPoints: number } | null;
  state?: 'ok' | 'not_instrumented';
}

export interface AiAssistantRow {
  assistant: string;
  visitors: number;
}

export interface AiLandingRow {
  path: string;
  visitors: number;
  signups: number;
}

export interface AiReferralsResult {
  visitors: number;
  signups: number;
  conversion: number;
  byAssistant: AiAssistantRow[];
  topLandingPages: AiLandingRow[];
  trend: { date: string; visitors: number }[];
}

export interface BlogRow {
  title: string;
  path: string;
  publishedAt: string | null;
  organicClicks: number | null;
  impressions: number | null;
  ctr: number | null;
  position: number | null;
  pageviews: number | null;
  readers: number | null;
  avgTimeOnPageSeconds: number | null;
  signupsFromReaders: number | null;
  readerToSignupRate: number | null;
  lastChange?: { summary: string; result: string | null } | null;
}

export interface BlogSummary {
  blogShareOfOrganicClicks: number | null;
  postsPublishedInPeriod: number;
  signupsFromBlogReaders: number | null;
  blogShareOfSignups: number | null;
}

export interface BlogAnalyticsResult {
  rows: BlogRow[];
  summary: BlogSummary;
  /** paths seen in one source but not others — surfaced in the UI */
  unmatched: { path: string; sources: string[] }[];
}

export interface PageMetrics {
  path: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  pageviews: number;
  visitors: number;
  signups: number;
}
