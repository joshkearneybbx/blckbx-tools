import 'server-only';
import { oldSiteComparisonOn } from '../marketing/launch';
import { isDbAvailable } from '../db/client';
import { getLinkedinReport, type LinkedinReport } from '../linkedin/report';
import type { MarketingPeriod } from '../marketing/period';
import { cached } from '../marketing/respond';
import { getSearchReport, type SearchReport } from '../marketing/search';
import {
  loadBlckbook,
  loadEmail,
  loadSignupLines,
  loadSummary,
  loadTrend,
  loadWebsite,
  sourcesConnected,
  type BlckbookResult,
  type EmailResult,
  type SignupLine,
} from '../marketing/sources';
import type { MonthlySummary } from '../marketing/summary';
import type { TrendMetric, TrendResponse } from '../marketing/trendPoints';
import { getWebsiteEras, websiteUnavailableReason, type WebsiteEras, type WebsiteReport } from '../marketing/website';
import { isDemoMode } from '../marketing/demo';

/** Channels a report can include, in the order they appear. */
export const REPORT_SECTIONS = ['website', 'email', 'blckbook', 'search', 'linkedin'] as const;
export type ReportSection = (typeof REPORT_SECTIONS)[number];

export const SECTION_TITLES: Record<ReportSection, string> = {
  website: 'Website',
  email: 'Email',
  blckbook: 'BlckBook',
  search: 'Google search',
  linkedin: 'LinkedIn',
};

/** A section's data, or why it isn't there. One failing source never blanks the report. */
export type Loaded<T> = { state: 'ok'; data: T } | { state: 'error' };

export interface ReportOptions {
  period: MarketingPeriod;
  include: ReportSection[];
  trendMetric: TrendMetric;
  /** Optional staff notes, plain text. */
  notes: string;
}

export interface ReportData extends ReportOptions {
  generatedAt: string;
  summary: Loaded<MonthlySummary>;
  signups: Loaded<SignupLine[]>;
  trend: Loaded<TrendResponse>;
  website?: Loaded<WebsiteReport>;
  /** The old site's last 28 days and the new site so far. */
  websiteEras?: Loaded<WebsiteEras>;
  email?: Loaded<EmailResult>;
  /** Person-level detail is removed below: reports never carry member identifiers. */
  blckbook?: Loaded<BlckbookResult>;
  search?: Loaded<SearchReport>;
  linkedin?: Loaded<LinkedinReport | { connected: false; reason: string }>;
  demo: boolean;
}

async function settle<T>(p: Promise<T>, what: string): Promise<Loaded<T>> {
  try {
    return { state: 'ok', data: await p };
  } catch (err) {
    console.error(`[report] ${what}`, err instanceof Error ? err.message : err);
    return { state: 'error' };
  }
}

/** Removes anything about individual people. */
export function withoutPeople(b: BlckbookResult): BlckbookResult {
  return b.connected ? { ...b, topMembers: [] } : b;
}

/**
 * Loads everything the report needs once, up front, so the whole PDF is one
 * snapshot. Uses the same cached loaders as the pages, so figures match.
 */
export async function loadReportData(opts: ReportOptions): Promise<ReportData> {
  const p = opts.period;
  const has = (s: ReportSection) => opts.include.includes(s);
  // Reports use the main website, matching the launch-day baseline.
  const searchKey = `search:main:${p.current.start}:${p.current.end}:${p.comparable ? p.previous.start : '-'}`;

  // The old website only appears once the new one has four weeks of figures.
  const wantEras = has('website') && oldSiteComparisonOn() && !isDemoMode() && !websiteUnavailableReason();
  const [summary, signups, trend, website, email, blckbook, search, linkedin, websiteEras] = await Promise.all([
    settle(loadSummary(p), 'summary'),
    settle(loadSignupLines(p), 'sign-ups'),
    settle(loadTrend(opts.trendMetric), 'trend'),
    has('website') ? settle(loadWebsite(p), 'website') : undefined,
    has('email') ? settle(loadEmail(null), 'email') : undefined,
    has('blckbook') ? settle(loadBlckbook(p).then(withoutPeople), 'blckbook') : undefined,
    has('search') ? settle(cached(searchKey, () => getSearchReport(p, Date.now(), 'main')), 'search') : undefined,
    has('linkedin')
      ? settle<LinkedinReport | { connected: false; reason: string }>(
          isDbAvailable()
            ? getLinkedinReport(p)
            : Promise.resolve({ connected: false as const, reason: "LinkedIn uploads need the dashboard's database." }),
          'linkedin'
        )
      : undefined,
    wantEras ? settle(cached('website:eras', () => getWebsiteEras()), 'website eras') : undefined,
  ]);

  return {
    ...opts,
    generatedAt: new Date().toISOString(),
    summary,
    signups,
    trend,
    website,
    websiteEras,
    email,
    blckbook,
    search,
    linkedin,
    demo: sourcesConnected().demo,
  };
}

/** blckbx-marketing-2026-10.pdf for a calendar month; exact dates otherwise. */
export function reportFileName(p: MarketingPeriod): string {
  if (p.key === 'last_month') return `blckbx-marketing-${p.current.start.slice(0, 7)}.pdf`;
  return `blckbx-marketing-${p.current.start}-to-${p.current.end}.pdf`;
}
