import { normalizePath } from './paths';

export type Rating = 'working' | 'watch' | 'attention';

export interface ScorecardInput {
  path: string;
  clicks: number;
  prevClicks: number;
  impressions: number;
  ctr: number;
  position: number;
  /** Null when the source is not connected (never treated as zero). */
  issues: { critical: number; warning: number } | null;
  visitors: number | null;
  ctaClicks: number | null;
}

export interface ScorecardRow extends ScorecardInput {
  rating: Rating;
  reasons: string[];
}

/**
 * Plain-English rating rules, deliberately simple so anyone can check them:
 * - Needs attention: an urgent website-health issue, a big drop in Google
 *   clicks (30%+ from at least 10), or lots of Google views but almost no clicks.
 * - Working: Google clicks held or grew (from at least 10) with no urgent issues.
 * - Keep an eye on: everything else (small numbers, minor issues, mixed signals).
 */
/** compare is false when there is no earlier period to set the figures against. */
export function ratePage(p: ScorecardInput, compare = true): ScorecardRow {
  const attention: string[] = [];
  const good: string[] = [];
  const watch: string[] = [];

  if (p.issues && p.issues.critical > 0) {
    attention.push(`${p.issues.critical} urgent problem${p.issues.critical === 1 ? '' : 's'} that can hurt its Google ranking`);
  }
  if (compare && p.prevClicks >= 10 && p.clicks <= p.prevClicks * 0.7) {
    attention.push(`Visits from Google fell from ${p.prevClicks} to ${p.clicks}`);
  }
  if (p.impressions >= 200 && p.ctr < 0.01) {
    attention.push(`Shown ${p.impressions} times on Google but rarely clicked`);
  }

  if (p.clicks >= 10 && (!compare || p.clicks >= p.prevClicks)) {
    good.push(!compare ? `${p.clicks} visits from Google` : p.clicks > p.prevClicks ? `Visits from Google up from ${p.prevClicks} to ${p.clicks}` : `Steady at ${p.clicks} visits from Google`);
  }
  if (p.issues && p.issues.critical === 0 && p.issues.warning > 0) {
    watch.push(`${p.issues.warning} minor problem${p.issues.warning === 1 ? '' : 's'} on the page`);
  }
  if (p.clicks < 10 && (!compare || p.prevClicks < 10)) watch.push('Too few visits from Google to judge yet');
  if (p.position > 10 && p.impressions >= 50) watch.push(`Usually on page ${Math.ceil(p.position / 10)} of Google's results`);

  if (attention.length > 0) return { ...p, rating: 'attention', reasons: attention };
  if (good.length > 0) return { ...p, rating: 'working', reasons: [...good, ...watch] };
  return { ...p, rating: 'watch', reasons: watch.length ? watch : ['Small or mixed changes'] };
}

const ORDER: Record<Rating, number> = { attention: 0, watch: 1, working: 2 };

export function buildScorecard(
  gscPages: { page: string; clicks: number; prevClicks: number; impressions: number; ctr: number; position: number }[],
  issuesByPath: Record<string, { critical: number; warning: number; info: number }> | null,
  posthogByPath: Map<string, { visitors: number; ctaClicks: number }> | null,
  websiteHosts?: string[],
  compare = true
): ScorecardRow[] {
  const merged = new Map<string, ScorecardInput>();
  const hosts = websiteHosts?.map((h) => h.toLowerCase());
  for (const g of gscPages) {
    // The Search Console domain property also covers app and campaign subdomains.
    if (hosts && /^https?:\/\//i.test(g.page) && !hosts.includes(new URL(g.page).hostname.toLowerCase())) continue;
    const path = normalizePath(g.page);
    const existing = merged.get(path);
    // GSC can report the same path on several hosts/protocols; add them up.
    if (existing) {
      existing.clicks += g.clicks;
      existing.prevClicks += g.prevClicks;
      existing.impressions += g.impressions;
      existing.ctr = existing.impressions > 0 ? existing.clicks / existing.impressions : 0;
      continue;
    }
    const issues = issuesByPath ? issuesByPath[path] ?? { critical: 0, warning: 0, info: 0 } : null;
    const ph = posthogByPath?.get(path);
    merged.set(path, {
      path,
      clicks: g.clicks,
      prevClicks: g.prevClicks,
      impressions: g.impressions,
      ctr: g.ctr,
      position: g.position,
      issues: issues ? { critical: issues.critical, warning: issues.warning } : null,
      visitors: posthogByPath ? ph?.visitors ?? 0 : null,
      ctaClicks: posthogByPath ? ph?.ctaClicks ?? 0 : null,
    });
  }
  return [...merged.values()]
    .map((p) => ratePage(p, compare))
    .sort((a, b) => ORDER[a.rating] - ORDER[b.rating] || b.impressions - a.impressions);
}
