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
export function ratePage(p: ScorecardInput): ScorecardRow {
  const attention: string[] = [];
  const good: string[] = [];
  const watch: string[] = [];

  if (p.issues && p.issues.critical > 0) {
    attention.push(`${p.issues.critical} urgent website-health issue${p.issues.critical === 1 ? '' : 's'}`);
  }
  if (p.prevClicks >= 10 && p.clicks <= p.prevClicks * 0.7) {
    attention.push(`Google clicks fell from ${p.prevClicks} to ${p.clicks}`);
  }
  if (p.impressions >= 200 && p.ctr < 0.01) {
    attention.push(`Seen ${p.impressions} times on Google but rarely clicked`);
  }

  if (p.clicks >= 10 && p.clicks >= p.prevClicks) {
    good.push(p.clicks > p.prevClicks ? `Google clicks up from ${p.prevClicks} to ${p.clicks}` : `Steady at ${p.clicks} Google clicks`);
  }
  if (p.issues && p.issues.critical === 0 && p.issues.warning > 0) {
    watch.push(`${p.issues.warning} minor website-health issue${p.issues.warning === 1 ? '' : 's'}`);
  }
  if (p.clicks < 10 && p.prevClicks < 10) watch.push('Too few Google clicks to judge yet');
  if (p.position > 10 && p.impressions >= 50) watch.push(`Usually on Google page ${Math.ceil(p.position / 10)}`);

  if (attention.length > 0) return { ...p, rating: 'attention', reasons: attention };
  if (good.length > 0) return { ...p, rating: 'working', reasons: [...good, ...watch] };
  return { ...p, rating: 'watch', reasons: watch.length ? watch : ['Mixed or small changes'] };
}

const ORDER: Record<Rating, number> = { attention: 0, watch: 1, working: 2 };

export function buildScorecard(
  gscPages: { page: string; clicks: number; prevClicks: number; impressions: number; ctr: number; position: number }[],
  issuesByPath: Record<string, { critical: number; warning: number; info: number }> | null,
  posthogByPath: Map<string, { visitors: number; ctaClicks: number }> | null,
  websiteHosts?: string[]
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
    .map(ratePage)
    .sort((a, b) => ORDER[a.rating] - ORDER[b.rating] || b.impressions - a.impressions);
}
