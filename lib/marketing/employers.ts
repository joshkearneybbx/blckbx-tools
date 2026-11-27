import 'server-only';
import { BOT_FILTER_SQL, runHogQL } from '../posthog';
import type { Period } from '../types';
import { websiteConfig } from './website';
import { employerFor, NOT_A_FIRM, type EmployerRow } from './employerNames';

export { type EmployerRow } from './employerNames';

export interface EmployerReport {
  rows: EmployerRow[];
  /** Members whose payment page did not say which firm, and who opened no single firm's page. */
  firmNotRecorded: number;
}

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

/**
 * Visits and new members per employer joining page (join.blckbx.co.uk/<firm>). The address's first
 * part is reduced to letters only, so /clifford-chance and /cliffordchance count as one firm.
 * The joining site is separate from blckbx.co.uk and did not change at the website launch, so this
 * covers the chosen dates in full.
 */
export async function getEmployerReport(current: Period): Promise<EmployerReport> {
  const cfg = websiteConfig();
  // One row per person and address, so a person who used two addresses of one firm counts once.
  const { results } = await runHogQL(
    `SELECT person_id, slug, max(match(path, {paid})) AS paid
     FROM (
       SELECT person_id, coalesce(properties.$pathname, '') AS path,
         replaceRegexpAll(lower(splitByChar('/', coalesce(properties.$pathname, ''))[2]), '[^a-z]', '') AS slug
       FROM events
       WHERE event = '$pageview' AND properties.$host IN {joinHosts} AND ${BOT_FILTER_SQL}
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
     )
     GROUP BY person_id, slug
     LIMIT 50000`,
    { joinHosts: cfg.joinHosts, paid: cfg.paidPathPattern, start: `${current.start} 00:00:00`, end: `${current.end} 23:59:59` }
  );
  return summariseEmployers(results.map((r) => ({ person: String(r[0]), slug: String(r[1] ?? ''), paid: Boolean(num(r[2])) })));
}

/** Folds person-and-address rows into one row per firm, counting each person once per firm. */
export function summariseEmployers(raw: { person: string; slug: string; paid: boolean }[]): EmployerReport {
  const firms = new Map<string, { name: string; visited: Set<string>; members: Set<string> }>();
  const notRecorded = new Set<string>();
  for (const r of raw) {
    if (r.slug === 'paymentsuccessful') {
      notRecorded.add(r.person);
      continue;
    }
    if (NOT_A_FIRM.has(r.slug)) continue;
    const firm = employerFor(r.slug);
    const f = firms.get(firm.key) ?? { name: firm.name, visited: new Set<string>(), members: new Set<string>() };
    f.visited.add(r.person);
    if (r.paid) f.members.add(r.person);
    firms.set(firm.key, f);
  }
  // Since 9 November 2026 payments end on /payment-successful without the firm in the address.
  // Credit those to the firm whose page the person opened; if none or several, the firm is unknown.
  for (const person of [...notRecorded]) {
    const visitedFirms = [...firms.entries()].filter(([key, f]) => key !== 'other' && f.visited.has(person));
    if ([...firms.values()].some((f) => f.members.has(person))) notRecorded.delete(person);
    else if (visitedFirms.length === 1) {
      visitedFirms[0][1].members.add(person);
      notRecorded.delete(person);
    }
  }
  const order = (k: string) => (k === 'other' ? 2 : k === 'default' ? 1 : 0);
  const rows: EmployerRow[] = [...firms.entries()]
    .map(([key, f]) => ({ key, name: f.name, visited: f.visited.size, members: f.members.size }))
    .sort((a, b) => order(a.key) - order(b.key) || b.members - a.members || b.visited - a.visited || a.name.localeCompare(b.name));
  return { rows, firmNotRecorded: notRecorded.size };
}

