import { describe, expect, it } from 'vitest';
import { classifyFirstVisit, prettyTag, summariseSources, type FirstVisit } from '@/lib/marketing/blckbookSources';

const visit = (v: Partial<FirstVisit>): FirstVisit => ({
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  utmContent: '',
  referrer: '',
  sharedList: false,
  ...v,
});

describe('classifyFirstVisit', () => {
  it('uses UTM tags first', () => {
    expect(classifyFirstVisit(visit({ utmSource: 'email', utmMedium: 'email', utmCampaign: 'gift-guide-2026', utmContent: 'the-homebody', referrer: 'lsm45.r.sp1-brevo.net' })))
      .toEqual({ channel: 'Email', detail: 'Gift guide 2026: The homebody' });
    expect(classifyFirstVisit(visit({ utmSource: 'email', utmCampaign: 'gift-guide-2026' }))).toEqual({ channel: 'Email', detail: 'Gift guide 2026: Link not named' });
    expect(classifyFirstVisit(visit({ utmSource: 'blckbx', utmMedium: 'website', utmContent: 'guide-button' }))).toEqual({ channel: 'BlckBx website', detail: 'Guide button' });
    expect(classifyFirstVisit(visit({ utmSource: 'linkedin', utmMedium: 'social', utmContent: 'christmas-stress' }))).toEqual({ channel: 'LinkedIn', detail: 'Christmas stress' });
    expect(classifyFirstVisit(visit({ utmSource: 'awin' }))).toEqual({ channel: 'Awin', detail: null });
  });

  it('drops the team test links', () => {
    expect(classifyFirstVisit(visit({ utmSource: 'email', utmContent: 'test' }))).toBeNull();
    expect(classifyFirstVisit(visit({ utmSource: 'email', utmContent: 'Testing' }))).toBeNull();
  });

  it('falls back to the referring website', () => {
    expect(classifyFirstVisit(visit({ referrer: 'lsm45.r.bh.d.sendibt3.com' }))).toEqual({ channel: 'Email', detail: 'Untagged link' });
    expect(classifyFirstVisit(visit({ referrer: 'www.google.com' }))).toEqual({ channel: 'Search engines', detail: 'Google' });
    expect(classifyFirstVisit(visit({ referrer: 'www.linkedin.com' }))).toEqual({ channel: 'LinkedIn', detail: 'Untagged link' });
    expect(classifyFirstVisit(visit({ referrer: 'm.facebook.com' }))).toEqual({ channel: 'Social media', detail: 'Facebook' });
    expect(classifyFirstVisit(visit({ referrer: 'blckbx.co.uk' }))).toEqual({ channel: 'BlckBx website', detail: 'Untagged link' });
    expect(classifyFirstVisit(visit({ referrer: 'linktr.ee' }))).toEqual({ channel: 'Other websites', detail: 'linktr.ee' });
  });

  it('spots shared gift lists, then no referrer', () => {
    expect(classifyFirstVisit(visit({ sharedList: true }))).toEqual({ channel: 'A shared gift list', detail: null });
    expect(classifyFirstVisit(visit({ referrer: '$direct' }))).toEqual({ channel: 'No referrer', detail: null });
    expect(classifyFirstVisit(visit({}))).toEqual({ channel: 'No referrer', detail: null });
  });
});

describe('summariseSources', () => {
  it('groups by channel, biggest first, each person once', () => {
    const out = summariseSources([
      { ...visit({ utmSource: 'email', utmCampaign: 'gift-guide-2026' }), people: 10, signups: 2, openers: 4 },
      { ...visit({ referrer: 'lsm45.r.sp1-brevo.net' }), people: 3, signups: 1, openers: 0 },
      { ...visit({}), people: 8, signups: 1, openers: 2 },
      { ...visit({ referrer: '$direct' }), people: 4, signups: 0, openers: 1 },
      { ...visit({ utmSource: 'email', utmContent: 'test' }), people: 1, signups: 1, openers: 0 },
    ]);
    expect(out.map((r) => [r.channel, r.people, r.signups])).toEqual([
      ['Email', 13, 3],
      ['No referrer', 12, 1],
    ]);
    expect(out[0].parts.map((p) => p.detail)).toEqual(['Gift guide 2026: Link not named', 'Untagged link']);
  });

  it('writes tags in plain English', () => {
    expect(prettyTag('december-2nd')).toBe('December 2nd');
    expect(prettyTag('card_by_personality')).toBe('Card by personality');
  });
});
