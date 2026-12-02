import 'server-only';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from './db/client';
import { opportunities, type NewOpportunity } from './db/schema';
import { getGscPages, getGscQueries } from './gsc';
import { getFunnel } from './posthog';
import { getBlogAnalytics } from './blog';
import { isStrikingDistance } from './classify';
import { expectedCtr, iceScore } from './opportunity.config';
import { isBlogPath, normalizePath } from './paths';
import { getEnv } from './env';
import { MAIN_SITE_PREFIX } from './marketing/search';

export interface OpportunityCandidate {
  pagePath: string | null;
  category: 'seo' | 'cro' | 'content' | 'technical';
  title: string;
  hypothesis: string;
  evidence: Record<string, unknown> & { rule: string };
  impact: number;
  confidence: number;
  ease: number;
}

const RULE_CAP = 5;
const OPEN_STATUSES = ['idea', 'planned', 'in_progress'] as const;

function candidatesToStrikingDistance(
  rows: { query: string; position: number; impressions: number; clicks: number }[]
): OpportunityCandidate[] {
  return rows
    .filter((r) => isStrikingDistance(r.position, r.impressions))
    .slice(0, RULE_CAP)
    .map((r) => ({
      pagePath: null,
      category: 'seo' as const,
      title: `Get onto Google's first page for "${r.query}"`,
      hypothesis: `We're close: on average we're in position ${r.position.toFixed(1)} for this search, and Google showed us ${Math.round(r.impressions)} times. Adding more useful detail to the page and linking to it from other pages could move it onto the first page and bring more visits.`,
      evidence: { rule: 'striking_distance', query: r.query, position: r.position, impressions: r.impressions, clicks: r.clicks },
      impact: 3,
      confidence: 3,
      ease: 3,
    }));
}

function candidatesLowCtr(rows: { query: string; position: number; impressions: number; ctr: number }[]): OpportunityCandidate[] {
  return rows
    .filter((r) => r.position <= 10 && r.impressions > 100 && r.ctr < expectedCtr(r.position))
    .slice(0, RULE_CAP)
    .map((r) => ({
      pagePath: null,
      category: 'cro' as const,
      title: `Make our Google listing more tempting for "${r.query}"`,
      hypothesis: `Only ${(r.ctr * 100).toFixed(1)}% of people who saw us for this search clicked, against about ${(expectedCtr(r.position) * 100).toFixed(1)}% we'd expect at position ${r.position.toFixed(1)}. A clearer page title and description could win more of those clicks.`,
      evidence: { rule: 'low_ctr', query: r.query, position: r.position, ctr: r.ctr, expectedCtr: expectedCtr(r.position), impressions: r.impressions },
      impact: 3,
      confidence: 4,
      ease: 4,
    }));
}

function candidatesTrafficNoConversion(rows: { path: string; readers: number | null; readerToSignupRate: number | null }[]): OpportunityCandidate[] {
  const withReaders = rows.filter((r) => r.readers != null && r.readerToSignupRate != null);
  if (withReaders.length < 4) return [];
  const sorted = [...withReaders].sort((a, b) => (b.readers ?? 0) - (a.readers ?? 0));
  const topCount = Math.max(1, Math.floor(sorted.length * 0.2));
  const top = sorted.slice(0, topCount);
  const rates = withReaders.map((r) => r.readerToSignupRate!).sort((a, b) => a - b);
  const q1 = rates[Math.floor(rates.length * 0.25)];
  return top
    .filter((r) => (r.readerToSignupRate ?? 1) <= q1)
    .slice(0, RULE_CAP)
    .map((r) => ({
      pagePath: normalizePath(r.path),
      category: 'cro' as const,
      title: `Add a clearer next step on ${normalizePath(r.path)}`,
      hypothesis: `This is one of our most-read pages, but only ${((r.readerToSignupRate ?? 0) * 100).toFixed(1)}% of its readers go on to sign up. A clear button or link to the next step could turn more readers into members.`,
      evidence: { rule: 'traffic_no_conversion', readers: r.readers, readerToSignupRate: r.readerToSignupRate },
      impact: 4,
      confidence: 3,
      ease: 3,
    }));
}

function candidatesFunnelLeak(
  cur: { largestDrop: { from: string; to: string; dropPoints: number } | null },
  prev: { largestDrop: { from: string; to: string; dropPoints: number } | null }
): OpportunityCandidate[] {
  if (!cur.largestDrop || !prev.largestDrop) return [];
  const grew = cur.largestDrop.dropPoints - prev.largestDrop.dropPoints;
  if (grew <= 5) return [];
  return [
    {
      pagePath: null,
      category: 'cro' as const,
      title: `Find out why people stop between "${cur.largestDrop.from}" and "${cur.largestDrop.to}"`,
      hypothesis: `More people are dropping out at this step of joining than before (${grew.toFixed(1)} percentage points more than the period before). Fixing what puts them off could bring more members.`,
      evidence: {
        rule: 'funnel_leak',
        from: cur.largestDrop.from,
        to: cur.largestDrop.to,
        dropPoints: cur.largestDrop.dropPoints,
        previousDropPoints: prev.largestDrop.dropPoints,
      },
      impact: 4,
      confidence: 3,
      ease: 3,
    },
  ];
}

function candidatesDecayingPosts(
  rows: { page: string; clicks: number; prevClicks: number }[],
  isBlog: (p: string) => boolean
): OpportunityCandidate[] {
  return rows
    .filter((r) => isBlog(r.page) && r.prevClicks >= 10 && (r.clicks - r.prevClicks) / r.prevClicks < -0.3)
    .slice(0, RULE_CAP)
    .map((r) => ({
      pagePath: normalizePath(r.page),
      category: 'content' as const,
      title: `Update the blog post ${normalizePath(r.page)}`,
      hypothesis: `Visits from Google fell from ${r.prevClicks} to ${r.clicks}. Bringing the post up to date could win them back.`,
      evidence: { rule: 'decaying_post', clicks: r.clicks, prevClicks: r.prevClicks },
      impact: 3,
      confidence: 3,
      ease: 4,
    }));
}

function candidatesContentGap(rows: { query: string; impressions: number; position: number }[]): OpportunityCandidate[] {
  return rows
    .filter((r) => r.impressions > 200 && r.position > 20)
    .slice(0, RULE_CAP)
    .map((r) => ({
      pagePath: null,
      category: 'content' as const,
      title: `Write about "${r.query}"`,
      hypothesis: `Google showed us ${Math.round(r.impressions)} times for this search, but none of our pages is in the top 20 results. A page that answers it properly could start bringing visits.`,
      evidence: { rule: 'content_gap', query: r.query, impressions: r.impressions, position: r.position },
      impact: 4,
      confidence: 3,
      ease: 2,
    }));
}

/** Rule 7 (mobile gap) needs device-level conversion per page; not yet wired. */
function candidatesMobileGap(): OpportunityCandidate[] {
  return [];
}

export async function generateCandidates(): Promise<OpportunityCandidate[]> {
  const env = getEnv();
  const isBlog = (p: string) => isBlogPath(p, env.blogPathPrefix, env.blogHosts);

  const [queries, pages, funnel, blog] = await Promise.all([
    // Main website only: the Search Console property also covers Activities in London and other BlckBx sites.
    getGscQueries(28, { pageContains: MAIN_SITE_PREFIX }),
    getGscPages(28, { pageContains: MAIN_SITE_PREFIX }),
    getFunnel(28),
    getBlogAnalytics(28),
  ]);

  return [
    ...candidatesToStrikingDistance(queries.rows),
    ...candidatesLowCtr(queries.rows),
    ...candidatesTrafficNoConversion(blog.rows),
    ...candidatesFunnelLeak(funnel.current, funnel.previous),
    ...candidatesDecayingPosts(pages.rows, isBlog),
    ...candidatesContentGap(queries.rows),
    ...candidatesMobileGap(),
  ];
}

export interface NightlyResult {
  created: number;
  skippedDuplicates: number;
  totalCandidates: number;
  dbAvailable: boolean;
}

/** Creates opportunities from rules, skipping duplicates on open items. */
export async function runNightlyRules(): Promise<NightlyResult> {
  const db = getDb();
  const candidates = await generateCandidates();
  if (!db) {
    console.warn('[opportunities] DATABASE_URL not set; candidates generated but not stored:', candidates.length);
    return { created: 0, skippedDuplicates: 0, totalCandidates: candidates.length, dbAvailable: false };
  }

  const openRows = await db
    .select()
    .from(opportunities)
    .where(inArray(opportunities.status, [...OPEN_STATUSES]));

  // Dedup key: rule + page + query (query-level rules share page_path=null).
  const keyOf = (rule: string, pagePath: string | null, query?: unknown) =>
    `${rule}|${pagePath ?? ''}|${typeof query === 'string' ? query : ''}`;

  const openKeys = new Set(
    openRows.map((o) => {
      const ev = o.evidence as { rule?: string; query?: string };
      return keyOf(ev?.rule ?? '', o.pagePath, ev?.query);
    })
  );

  let created = 0;
  let skipped = 0;
  for (const c of candidates) {
    const key = keyOf(c.evidence.rule, c.pagePath, c.evidence.query);
    if (openKeys.has(key)) {
      skipped++;
      continue;
    }
    openKeys.add(key);
    const row: NewOpportunity = {
      pagePath: c.pagePath,
      category: c.category,
      title: c.title,
      hypothesis: c.hypothesis,
      evidence: c.evidence,
      source: 'rule',
      impact: c.impact,
      confidence: c.confidence,
      ease: c.ease,
      score: iceScore(c.impact, c.confidence, c.ease),
      status: 'idea',
    };
    await db.insert(opportunities).values(row);
    created++;
  }
  return { created, skippedDuplicates: skipped, totalCandidates: candidates.length, dbAvailable: true };
}

/** When a change is logged with an opportunity_id, move it to shipped. */
export async function markOpportunityShipped(opportunityId: string, seoChangeId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .update(opportunities)
    .set({
      status: 'shipped',
      seoChangeIds: sql`array_append(${opportunities.seoChangeIds}, ${seoChangeId}::uuid)`,
    })
    .where(and(eq(opportunities.id, opportunityId), inArray(opportunities.status, [...OPEN_STATUSES])));
}
