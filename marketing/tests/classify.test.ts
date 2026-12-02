import { describe, expect, it } from 'vitest';
import { classifyChannel, isBrandedQuery, isStrikingDistance } from '@/lib/classify';

const config = {
  aiReferrerDomains: ['chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'claude.ai', 'gemini.google.com', 'copilot.microsoft.com'],
  searchEngineDomains: ['google.', 'bing.com', 'duckduckgo.com', 'yahoo.'],
  socialDomains: ['twitter.com', 'x.com', 'linkedin.com', 'facebook.com', 'instagram.com', 'reddit.com', 'youtube.com', 'tiktok.com'],
};

describe('classifyChannel: one sample per channel (spec acceptance)', () => {
  const cases: [string, Parameters<typeof classifyChannel>[0], string][] = [
    ['Paid', { utm_medium: 'cpc', utm_source: 'google' }, 'Paid'],
    ['Paid (paid_*)', { utm_medium: 'paid_social' }, 'Paid'],
    ['Email', { utm_medium: 'email', utm_source: 'newsletter' }, 'Email'],
    ['AI assistants', { referring_domain: 'chatgpt.com' }, 'AI assistants'],
    ['AI assistants (perplexity)', { referring_domain: 'www.perplexity.ai' }, 'AI assistants'],
    ['Organic search', { referring_domain: 'www.google.co.uk' }, 'Organic search'],
    ['Social', { referring_domain: 'www.linkedin.com' }, 'Social'],
    ['Referral', { referring_domain: 'partner-site.example.com' }, 'Referral'],
    ['Direct', {}, 'Direct'],
    ['Direct (empty strings)', { utm_medium: '', utm_source: '', referring_domain: '' }, 'Direct'],
  ];
  for (const [name, props, expected] of cases) {
    it(`classifies ${name}`, () => {
      expect(classifyChannel(props, config)).toBe(expected);
    });
  }

  it('first match wins: email medium beats AI referrer', () => {
    expect(classifyChannel({ utm_medium: 'email', referring_domain: 'chatgpt.com' }, config)).toBe('Email');
  });
});

describe('isBrandedQuery', () => {
  const terms = ['blckbx', 'blck bx', 'blkbx'];
  it('matches brand terms case-insensitively', () => {
    expect(isBrandedQuery('BlckBx review', terms)).toBe(true);
    expect(isBrandedQuery('what is blkbx', terms)).toBe(true);
  });
  it('does not match non-branded', () => {
    expect(isBrandedQuery('lifestyle assistant uk', terms)).toBe(false);
  });
});

describe('isStrikingDistance', () => {
  it('flags position 8-20 with >100 impressions', () => {
    expect(isStrikingDistance(12, 150)).toBe(true);
  });
  it('does not flag outside the band', () => {
    expect(isStrikingDistance(5, 150)).toBe(false);
    expect(isStrikingDistance(12, 50)).toBe(false);
    expect(isStrikingDistance(22, 5000)).toBe(false);
  });
});
