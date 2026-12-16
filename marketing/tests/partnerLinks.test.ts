import { describe, expect, it } from 'vitest';
import { channelMultiIfHogQL } from '@/lib/classify';
import { PARTNERS, partnerForTag, partnerLink, partnerTag, summarisePartners } from '@/lib/marketing/partnerLinks';

describe('partner links', () => {
  it('gives every company a unique, URL-safe tag', () => {
    const tags = PARTNERS.map(partnerTag);
    expect(new Set(tags).size).toBe(PARTNERS.length);
    for (const t of tags) expect(t).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('turns names into readable tags', () => {
    expect(partnerTag('Mr & Mrs Smith')).toBe('mr-and-mrs-smith');
    expect(partnerTag('Sharky + George')).toBe('sharky-and-george');
    expect(partnerTag("Freddie's Flowers")).toBe('freddies-flowers');
    expect(partnerTag('Lüsnerhof Hotel')).toBe('lusnerhof-hotel');
    expect(partnerTag('Coworth Park Hotel (Ascot)')).toBe('coworth-park-hotel-ascot');
  });

  it('builds the link with the partnership tags', () => {
    expect(partnerLink('Boots')).toBe(
      'https://blckbx.co.uk/?utm_source=boots&utm_medium=partnership&utm_campaign=partner-link#membership-tiers'
    );
  });

  it('finds the company from a tag even with different case or dashes', () => {
    expect(partnerForTag('mr-and-mrs-smith')).toBe('Mr & Mrs Smith');
    expect(partnerForTag('MrAndMrsSmith')).toBe('Mr & Mrs Smith');
    expect(partnerForTag('not-a-partner')).toBeNull();
  });

  it('credits payments and enquiries only when they came after the link visit', () => {
    const rows = summarisePartners([
      { tag: 'boots', firstLinkAt: 100, visitedInPeriod: true, paidAt: 200, enquiredAt: 0 },
      { tag: 'Boots', firstLinkAt: 100, visitedInPeriod: true, paidAt: 0, enquiredAt: 150 },
      // Paid before ever using the link: not credited.
      { tag: 'boots', firstLinkAt: 300, visitedInPeriod: true, paidAt: 200, enquiredAt: 0 },
      // Clicked before these dates, paid in them.
      { tag: 'go-ape', firstLinkAt: 50, visitedInPeriod: false, paidAt: 500, enquiredAt: 0 },
      // Clicked before these dates and did nothing in them: no row.
      { tag: 'zooki', firstLinkAt: 50, visitedInPeriod: false, paidAt: 0, enquiredAt: 0 },
      { tag: 'bootz', firstLinkAt: 10, visitedInPeriod: true, paidAt: 0, enquiredAt: 0 },
    ]);
    expect(rows.map((r) => [r.name, r.visited, r.members, r.enquiries])).toEqual([
      ['Boots', 3, 1, 1],
      ['Go Ape', 0, 1, 0],
      ['Tag not on the list: “bootz”', 1, 0, 0],
    ]);
  });

  it('classifies partner-link visits as their own source when asked', () => {
    const base = { aiReferrerDomains: [], searchEngineDomains: [], socialDomains: [] };
    expect(channelMultiIfHogQL({ ...base, partnerMedium: 'partnership' })).toContain("= 'partnership', 'Partner links'");
    expect(channelMultiIfHogQL(base)).not.toContain('Partner links');
  });
});
