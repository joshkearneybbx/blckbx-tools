import { describe, expect, it } from 'vitest';
import { buildScorecard, ratePage, type ScorecardInput } from '@/lib/scorecard';

const base: ScorecardInput = {
  path: '/x', clicks: 20, prevClicks: 20, impressions: 400, ctr: 0.05, position: 6,
  issues: { critical: 0, warning: 0 }, visitors: null, ctaClicks: null,
};

describe('ratePage', () => {
  it('flags urgent health issues', () => {
    expect(ratePage({ ...base, issues: { critical: 2, warning: 0 } }).rating).toBe('attention');
  });
  it('flags a 30%+ drop in Google clicks from at least 10', () => {
    const r = ratePage({ ...base, clicks: 7, prevClicks: 10 });
    expect(r.rating).toBe('attention');
    expect(r.reasons[0]).toContain('fell from 10 to 7');
  });
  it('flags pages seen often but rarely clicked', () => {
    expect(ratePage({ ...base, impressions: 500, ctr: 0.005, clicks: 10, prevClicks: 10 }).rating).toBe('attention');
  });
  it('rates steady or growing pages as working', () => {
    expect(ratePage({ ...base, clicks: 30 }).rating).toBe('working');
    expect(ratePage(base).rating).toBe('working');
  });
  it('keeps small pages on watch rather than judging them', () => {
    const r = ratePage({ ...base, clicks: 2, prevClicks: 3, impressions: 40 });
    expect(r.rating).toBe('watch');
    expect(r.reasons).toContain('Too few visits from Google to judge yet');
  });
  it('does not invent health issues when OpenSEO is not connected', () => {
    expect(ratePage({ ...base, issues: null }).reasons.join(' ')).not.toMatch(/health/);
  });
});

describe('buildScorecard', () => {
  it('joins sources by normalised path and keeps unconnected sources null', () => {
    const rows = buildScorecard(
      [{ page: 'https://blckbx.co.uk/Services/', clicks: 5, prevClicks: 20, impressions: 100, ctr: 0.05, position: 4 }],
      { '/services': { critical: 0, warning: 1, info: 0 } },
      null
    );
    expect(rows[0].path).toBe('/services');
    expect(rows[0].issues).toEqual({ critical: 0, warning: 1 });
    expect(rows[0].visitors).toBeNull();
    expect(rows[0].rating).toBe('attention');
  });
  it('sorts needs-attention pages first', () => {
    const rows = buildScorecard(
      [
        { page: '/good', clicks: 50, prevClicks: 40, impressions: 1000, ctr: 0.05, position: 3 },
        { page: '/bad', clicks: 5, prevClicks: 40, impressions: 1000, ctr: 0.05, position: 3 },
      ],
      null,
      null
    );
    expect(rows.map((r) => r.rating)).toEqual(['attention', 'working']);
  });
});

describe('website host filter', () => {
  it('excludes app and campaign subdomains from the scorecard', () => {
    const rows = buildScorecard(
      [
        { page: 'https://blckbx.co.uk/services', clicks: 20, prevClicks: 20, impressions: 300, ctr: 0.07, position: 5 },
        { page: 'https://activitiesinlondon.blckbx.co.uk/activity/1', clicks: 0, prevClicks: 2, impressions: 1500, ctr: 0, position: 7 },
      ],
      null,
      null,
      ['blckbx.co.uk']
    );
    expect(rows.map((r) => r.path)).toEqual(['/services']);
  });
});
