import 'server-only';
import { getEnv } from '../env';
import { BOT_FILTER_SQL, runHogQL } from '../posthog';
import type { Period } from '../types';
import { websiteConfig } from './website';
import { PARTNER_LINK, PARTNER_LOOKBACK_DAYS, summarisePartners, type PartnerRow } from './partnerLinks';

export interface PartnershipReport {
  rows: PartnerRow[];
}

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

/**
 * Everyone whose visit started from a partner link (utm_medium=partnership), from the lookback
 * window before the chosen dates to their end. Per person: the first partner tag they came in on,
 * whether a link visit fell in the chosen dates, and when they first paid or enquired in them.
 */
export async function getPartnershipReport(current: Period): Promise<PartnershipReport> {
  const cfg = websiteConfig();
  const from = new Date(Date.parse(`${current.start}T00:00:00Z`) - PARTNER_LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10);
  const isLink = `lower(coalesce(properties.$session_entry_utm_medium, '')) = {medium}`;
  const inPeriod = 'timestamp >= toDateTime({cs})';
  const path = "coalesce(properties.$pathname, '')";
  const firstAt = (cond: string) => `if(countIf(${cond}) > 0, toUnixTimestamp(minIf(timestamp, ${cond})), 0)`;
  const { results } = await runHogQL(
    `SELECT person_id,
       argMinIf(coalesce(properties.$session_entry_utm_source, ''), timestamp, ${isLink}) AS tag,
       ${firstAt(isLink)} AS first_link,
       countIf(${isLink} AND ${inPeriod}) > 0 AS visited,
       ${firstAt(`match(${path}, {paid}) AND ${inPeriod}`)} AS paid_at,
       ${firstAt(`match(${path}, {enquiry}) AND ${inPeriod}`)} AS enquired_at
     FROM events
     WHERE event = '$pageview' AND properties.$host IN {hosts} AND ${BOT_FILTER_SQL}
       AND timestamp >= toDateTime({from}) AND timestamp <= toDateTime({ce})
     GROUP BY person_id
     HAVING countIf(${isLink}) > 0
     LIMIT 50000`,
    {
      medium: PARTNER_LINK.medium,
      hosts: getEnv().websiteHosts,
      paid: cfg.paidPathPattern,
      enquiry: cfg.enquiryPathPattern,
      from: `${from} 00:00:00`,
      cs: `${current.start} 00:00:00`,
      ce: `${current.end} 23:59:59`,
    }
  );
  return {
    rows: summarisePartners(
      results.map((r) => ({
        tag: String(r[1] ?? ''),
        firstLinkAt: num(r[2]),
        visitedInPeriod: Boolean(num(r[3])),
        paidAt: num(r[4]),
        enquiredAt: num(r[5]),
      }))
    ),
  };
}
