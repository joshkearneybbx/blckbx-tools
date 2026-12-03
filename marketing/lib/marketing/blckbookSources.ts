/**
 * Where BlckBook visitors came from, in plain English.
 *
 * Each person is counted once, by their first page view in the chosen dates:
 * the UTM tags on the link if it had any, otherwise the website that sent them,
 * otherwise "no referrer". Links to BlckBook have carried UTM tags since
 * 23 November 2026, so visitors before then mostly show as "no referrer".
 */

/** First day BlckBook links carried UTM tags (utm_source and friends). */
export const BLCKBOOK_LINKS_TAGGED_FROM = '2026-11-23';

export interface FirstVisit {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  /** PostHog $referring_domain: '' or '$direct' when there was none. */
  referrer: string;
  /** First page was a shared gift list (/collections/shared/…). */
  sharedList: boolean;
}

export interface SourceCounts {
  people: number;
  signups: number;
  openers: number;
}

export interface BlckbookSourcePart extends SourceCounts {
  /** e.g. "Header link", "Untagged link"; null when there is nothing more to say. */
  detail: string | null;
}

export interface BlckbookSource extends SourceCounts {
  channel: string;
  parts: BlckbookSourcePart[];
}

export const NO_REFERRER = 'No referrer';

/** "the-homebody" → "The homebody", "gift-guide-2026" → "Gift guide 2026". */
export function prettyTag(tag: string): string {
  const s = tag.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
}

function site(domain: string): string {
  return domain.replace(/^www\./, '').replace(/^m\./, '');
}

const SEARCH: [RegExp, string][] = [
  [/(^|\.)google\./, 'Google'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)yahoo\./, 'Yahoo'],
  [/(^|\.)ecosia\.org$/, 'Ecosia'],
];
const SOCIAL: [RegExp, string][] = [
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, 'Facebook'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X (Twitter)'],
  [/(^|\.)threads\.net$/, 'Threads'],
];

/** Which channel a first visit belongs to, or null for the team's own test links. */
export function classifyFirstVisit(v: FirstVisit): { channel: string; detail: string | null } | null {
  const source = v.utmSource.trim().toLowerCase();
  const medium = v.utmMedium.trim().toLowerCase();
  const content = v.utmContent.trim();
  const campaign = v.utmCampaign.trim();
  // utm_content=test / testing: links the team sent to check the tagging.
  if (/^test/i.test(content)) return null;

  if (source) {
    const linkName = content ? prettyTag(content) : 'Link not named';
    if (source === 'email' || medium === 'email') {
      return { channel: 'Email', detail: campaign ? `${prettyTag(campaign)}: ${linkName}` : linkName };
    }
    if (source === 'blckbx' || medium === 'website') return { channel: 'BlckBx website', detail: linkName };
    if (source === 'linkedin') return { channel: 'LinkedIn', detail: linkName };
    return { channel: prettyTag(source), detail: content ? linkName : null };
  }

  const ref = site(v.referrer.trim().toLowerCase());
  if (/brevo|sendib|sendinblue/.test(ref)) return { channel: 'Email', detail: 'Untagged link' };
  if (v.sharedList) return { channel: 'A shared gift list', detail: null };
  if (!ref || ref === '$direct') return { channel: NO_REFERRER, detail: null };
  if (/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/.test(ref)) return { channel: 'LinkedIn', detail: 'Untagged link' };
  if (/(^|\.)blckbx\.co\.uk$/.test(ref)) return { channel: 'BlckBx website', detail: 'Untagged link' };
  for (const [re, name] of SEARCH) if (re.test(ref)) return { channel: 'Search engines', detail: name };
  for (const [re, name] of SOCIAL) if (re.test(ref)) return { channel: 'Social media', detail: name };
  return { channel: 'Other websites', detail: ref };
}

/** Groups first visits into channels, biggest first; each person is in exactly one row. */
export function summariseSources(rows: (FirstVisit & SourceCounts)[]): BlckbookSource[] {
  const channels = new Map<string, Map<string, BlckbookSourcePart>>();
  for (const r of rows) {
    const c = classifyFirstVisit(r);
    if (!c) continue;
    const parts = channels.get(c.channel) ?? new Map<string, BlckbookSourcePart>();
    channels.set(c.channel, parts);
    const key = c.detail ?? '';
    const p = parts.get(key) ?? { detail: c.detail, people: 0, signups: 0, openers: 0 };
    p.people += r.people;
    p.signups += r.signups;
    p.openers += r.openers;
    parts.set(key, p);
  }
  const bySize = (a: SourceCounts, b: SourceCounts) => b.people - a.people || b.signups - a.signups;
  return [...channels.entries()]
    .map(([channel, parts]) => {
      const list = [...parts.values()].sort(bySize);
      const sum = (k: keyof SourceCounts) => list.reduce((n, p) => n + p[k], 0);
      return { channel, people: sum('people'), signups: sum('signups'), openers: sum('openers'), parts: list };
    })
    .sort((a, b) => bySize(a, b) || a.channel.localeCompare(b.channel));
}
