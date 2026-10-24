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
  return list.some((entry) => {
    const e = entry.toLowerCase();
    // "google." style entries are prefixes; exact entries match on contains.
    return e.endsWith('.') ? d.startsWith(e) || d.includes(`.${e}`) : d.includes(e);
  });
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
 * HogQL multiIf expression mirroring the rules above.
 * `$referring_domain` / UTM props are substituted as columns; the domain
 * lists are baked in server-side from env (never from user input).
 */
export function channelMultiIfHogQL(config: {
  aiReferrerDomains: string[];
  searchEngineDomains: string[];
  socialDomains: string[];
}): string {
  const sqlList = (list: string[]) => list.map((d) => `'${d.replace(/'/g, "''")}'`).join(', ');
  return `multiIf(
    properties.utm_medium = 'cpc' OR startsWith(properties.utm_medium, 'paid'), 'Paid',
    properties.utm_medium = 'email', 'Email',
    hasAny(${sqlList(config.aiReferrerDomains)}, arrayConcat(
      [properties.utm_source], splitByChar(',', properties.$referring_domain))), 'AI assistants',
    arrayExists(x -> ${config.searchEngineDomains
      .map((d) => `position(x, '${d.replace(/'/g, "''")}') > 0`)
      .join(' OR ')}, splitByChar(',', properties.$referring_domain)), 'Organic search',
    arrayExists(x -> ${config.socialDomains
      .map((d) => `position(x, '${d.replace(/'/g, "''")}') > 0`)
      .join(' OR ')}, splitByChar(',', properties.$referring_domain)), 'Social',
    NOT empty(properties.$referring_domain), 'Referral',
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
