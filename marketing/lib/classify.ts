import type { Channel } from './types';

/**
 * Channel classification. Rules are applied in order; first match wins.
 * This TS implementation is the reference (and is unit-tested);
 * lib/posthog.ts mirrors the same rules as a HogQL multiIf so
 * classification runs on PostHog's server in live mode.
 */
export interface SessionProps {
  utm_medium?: string | null;
  utm_source?: string | null;
  referring_domain?: string | null;
}

const containsDomain = (domain: string | null | undefined, list: string[]): boolean => {
  if (!domain) return false;
  const d = domain.toLowerCase();
  return list.some((entry) => d.includes(entry.toLowerCase()));
};

export function classifyChannel(
  props: SessionProps,
  config: {
    aiReferrerDomains: string[];
    searchEngineDomains: string[];
    socialDomains: string[];
  }
): Channel {
  const medium = (props.utm_medium ?? '').toLowerCase();
  const source = (props.utm_source ?? '').toLowerCase();
  const domain = (props.referring_domain ?? '').toLowerCase();

  // 1. Paid
  if (medium === 'cpc' || medium.startsWith('paid')) return 'Paid';
  // 2. Email
  if (medium === 'email') return 'Email';
  // 3. AI assistants
  if (
    containsDomain(domain, config.aiReferrerDomains) ||
    containsDomain(source, config.aiReferrerDomains)
  )
    return 'AI assistants';
  // 4. Organic search
  if (containsDomain(domain, config.searchEngineDomains)) return 'Organic search';
  // 5. Social
  if (containsDomain(domain, config.socialDomains)) return 'Social';
  // 6. Any other referrer
  if (domain) return 'Referral';
  // 7. Nothing at all
  return 'Direct';
}

/**
 * HogQL multiIf expression mirroring the rules above (substring match on the
 * referring domain, like the spec's own SQL). Domain lists are baked in
 * server-side from env (never from user input).
 */
export function channelMultiIfHogQL(config: {
  aiReferrerDomains: string[];
  searchEngineDomains: string[];
  socialDomains: string[];
  /** Link-tracking domains of our email tools (Brevo: sendibt…), counted as Email. */
  emailReferrerDomains?: string[];
  /** Our own hosts: a visit referred by them is not a referral. */
  ownHosts?: string[];
  /** Property expressions to read, e.g. the session's entry referrer instead of the page's. */
  props?: { referringDomain?: string; utmSource?: string; utmMedium?: string };
  /** utm_medium of partner companies' tracking links; those visits become 'Partner links'. */
  partnerMedium?: string;
}): string {
  const q = (s: string) => `'${s.toLowerCase().replace(/'/g, "''")}'`;
  const rd = config.props?.referringDomain ?? 'properties.$referring_domain';
  const own = config.ownHosts?.length ? `, ${config.ownHosts.map(q).join(', ')}` : '';
  // PostHog writes "$direct" when there is no referrer.
  const domain = `if(lower(coalesce(${rd}, '')) IN ('$direct'${own}), '', lower(coalesce(${rd}, '')))`;
  const source = `lower(coalesce(${config.props?.utmSource ?? 'properties.utm_source'}, ''))`;
  const medium = `lower(coalesce(${config.props?.utmMedium ?? 'properties.utm_medium'}, ''))`;
  const anyOf = (hay: string, list: string[]) =>
    list.length === 0 ? 'false' : `(${list.map((e) => `position(${hay}, ${q(e)}) > 0`).join(' OR ')})`;
  const partner = config.partnerMedium ? `${medium} = ${q(config.partnerMedium)}, 'Partner links',\n    ` : '';
  return `multiIf(
    ${partner}${medium} = 'cpc' OR startsWith(${medium}, 'paid'), 'Paid',
    ${medium} = 'email' OR ${anyOf(domain, config.emailReferrerDomains ?? ['sendibt', 'brevo'])}, 'Email',
    ${anyOf(domain, config.aiReferrerDomains)} OR ${anyOf(source, config.aiReferrerDomains)}, 'AI assistants',
    ${anyOf(domain, config.searchEngineDomains)}, 'Organic search',
    ${anyOf(domain, config.socialDomains)}, 'Social',
    notEmpty(${domain}), 'Referral',
    'Direct')`;
}

/** Branded = query contains any brand term, case-insensitive. */
export function isBrandedQuery(query: string, brandTerms: string[]): boolean {
  const q = query.toLowerCase();
  return brandTerms.some((t) => q.includes(t.toLowerCase()));
}

/** Spec 5.3: position 8–20 with impressions > 100. */
export function isStrikingDistance(position: number, impressions: number): boolean {
  return position >= 8 && position <= 20 && impressions > 100;
}
