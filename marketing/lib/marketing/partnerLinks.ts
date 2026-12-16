/**
 * Tracking links for companies BlckBx has a partnership with. Each company shares its own link;
 * a visit that starts from one carries utm_medium=partnership and utm_source=<the company's tag>,
 * which PostHog keeps on every page of that visit. The dashboard counts who arrived that way and
 * who went on to pay or send an enquiry. Add a company here and run `pnpm partner-links` to
 * refresh partner-links.csv.
 */
export const PARTNER_LINK = {
  /** The membership tiers on the homepage. The tags go before the #, or browsers never send them. */
  landingPage: 'https://blckbx.co.uk/#membership-tiers',
  medium: 'partnership',
  campaign: 'partner-link',
} as const;

/** How far back a partner-link visit still counts for someone who pays or enquires in the chosen dates. */
export const PARTNER_LOOKBACK_DAYS = 90;

export const PARTNERS: readonly string[] = [
  '45 Park Lane Hotel',
  'Ace Maintenance',
  'Addison Lee',
  'Alps2Alps',
  'Amalfi Coast Dream',
  'Anzcro',
  'Apex External Cleaning Services',
  'Arena Flowers',
  'Aromatherapy Associates',
  'Athena Tuition',
  'Baby Broadway',
  'Bamford',
  'Bernard Andrews Roofing',
  'Blacklane',
  'Boots',
  'Cadogan Tate',
  'City Gardeners',
  'Clarks of Amersham - Removals',
  'Cloud Twelve',
  'Club Med',
  'CocoRio',
  'Coutts Electrical',
  'Coworth Park Hotel (Ascot)',
  'Cutter & Squidge',
  'CV Villas',
  'Daylesford',
  'Direct Ferries',
  'Divorce Surgery',
  'Dorchester Collection',
  'Engage Hospitality',
  'Environ Pest Control',
  'Fastrack VIP',
  'Ferryscanner',
  'Fix Upp',
  'FLOWERBX',
  'Flowers & Plants',
  "Freddie's Flowers",
  'GetYourGuide',
  'Glotech',
  'Go Ape',
  'Hamleys - Toys & Games',
  'Handy Squad',
  'Healf',
  'Holly & Co',
  'Hummingbird Bakery',
  'Hvar Away',
  'Impleo Grounds Maintenance',
  'Isle Blue',
  'Koru Kids',
  'Laundry Happy',
  'Le Collectionist',
  'Le Toy Van',
  'Lesante Cape',
  'London BioActive Pest Control',
  'Lüsnerhof Hotel',
  'Luxury Family Hotels',
  'Mamas & Papas',
  'MedExpress',
  'Moyses Stevens',
  'Mr & Mrs Smith',
  'Mystical Fairies',
  'Olivers Travels',
  'Patch Plants',
  'PlumGuide',
  'Posh Plum Catering',
  'Powder Byrne',
  'Prolux Carpet Cleaning',
  'Proximity Coach Travel',
  'Red Savannah',
  'Rinse Cleaning',
  'Rory Dobner',
  'Scott Dunn',
  'Send My Bag',
  'Sharky + George',
  'Shine Bright Window Cleaners',
  'Silver Saints',
  'Simpl Living',
  'Simpson Travel',
  'Six Star Cruises',
  'Ski Famille',
  'Ski Solutions',
  'Ski Vertigo',
  'Sparkle Dry Cleaner',
  'Spyscape London',
  'Take a Chef',
  'The Dorchester Hotel',
  'The Mama Menu',
  'The Thinking Traveller',
  'The Ultimate Travel Company',
  'The Valeters',
  'Ticketmaster',
  'VILLABEAT',
  'Villanovo',
  'Virgin Experience Days',
  'Waterdrop',
  'Waterstones',
  'White Dream Villas',
  'Williams & Yates',
  "Wilson's Window Cleaning",
  'Zooki',
  'Zürserhof Hotel',
];

/** "Mr & Mrs Smith" → "mr-and-mrs-smith", "Lüsnerhof Hotel" → "lusnerhof-hotel". */
export function partnerTag(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[&+]/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function partnerLink(name: string): string {
  const url = new URL(PARTNER_LINK.landingPage);
  url.searchParams.set('utm_source', partnerTag(name));
  url.searchParams.set('utm_medium', PARTNER_LINK.medium);
  url.searchParams.set('utm_campaign', PARTNER_LINK.campaign);
  return url.toString();
}

/** Letters and digits only, so "Mr-And-Mrs-Smith" or "mrandmrssmith" still find the company. */
const compact = (s: string) => partnerTag(s).replace(/-/g, '');
const byCompactTag = new Map(PARTNERS.map((name) => [compact(name), name]));

/** The company a utm_source tag belongs to, or null when it isn't one of ours (a typo or a new company). */
export function partnerForTag(tag: string): string | null {
  return byCompactTag.get(compact(tag)) ?? null;
}

export interface PartnerRow {
  /** The company's tag, or "unknown:<tag>" for a tag that isn't on the list. */
  key: string;
  name: string;
  /** Different people who arrived through the link in the chosen dates. */
  visited: number;
  /** People who paid in the chosen dates after arriving through the link. */
  members: number;
  /** People who sent an enquiry or asked for a call in the chosen dates after arriving through the link. */
  enquiries: number;
}

/** One person who arrived through a partner link: times are Unix seconds, 0 when it didn't happen. */
export interface PartnerPerson {
  tag: string;
  firstLinkAt: number;
  visitedInPeriod: boolean;
  paidAt: number;
  enquiredAt: number;
}

/** People to one row per company. A payment or enquiry counts only if it came after the link visit. */
export function summarisePartners(people: PartnerPerson[]): PartnerRow[] {
  const rows = new Map<string, PartnerRow>();
  for (const p of people) {
    const name = partnerForTag(p.tag);
    const key = name ? partnerTag(name) : `unknown:${p.tag.trim().toLowerCase() || '(blank)'}`;
    const row = rows.get(key) ?? { key, name: name ?? `Tag not on the list: “${p.tag.trim() || '(blank)'}”`, visited: 0, members: 0, enquiries: 0 };
    const after = (t: number) => t > 0 && p.firstLinkAt > 0 && t >= p.firstLinkAt;
    if (p.visitedInPeriod) row.visited += 1;
    if (after(p.paidAt)) row.members += 1;
    if (after(p.enquiredAt)) row.enquiries += 1;
    if (row.visited || row.members || row.enquiries) rows.set(key, row);
  }
  const unknown = (r: PartnerRow) => (r.key.startsWith('unknown:') ? 1 : 0);
  return [...rows.values()].sort(
    (a, b) =>
      unknown(a) - unknown(b) || b.members - a.members || b.enquiries - a.enquiries || b.visited - a.visited || a.name.localeCompare(b.name)
  );
}
