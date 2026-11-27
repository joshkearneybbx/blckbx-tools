import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { LinkedinFileError, parseLinkedinDate, parseLinkedinFile, postHeadline, tidyPlace } from '@/lib/linkedin/parse';
import { coverageFor } from '@/lib/linkedin/windows';
import { brandRegex, pageLabel, searchWindows } from '@/lib/marketing/search';
import { getMarketingPeriod } from '@/lib/marketing/period';

/** An Excel 97 workbook, the format LinkedIn exports. */
function xls(sheets: Record<string, unknown[][]>): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'biff8' }));
}

const METRIC_HEADERS = ['Date', 'Impressions (organic)', 'Impressions (total)', 'Unique impressions (organic)', 'Clicks (total)', 'Reactions (total)', 'Comments (total)', 'Reposts (total)'];

describe('LinkedIn file reader', () => {
  it('reads a content export: note row above the headers, daily rows and posts', () => {
    const file = xls({
      Metrics: [
        ['Aggregated engagement metrics…'],
        METRIC_HEADERS,
        ['10/25/2026', 91, 91, 47, 44, 9, 0, 0],
        ['10/26/2026', 170, 170, 44, 50, 18, 1, 0],
      ],
      'All posts': [
        ['Engagement metrics for individual posts…'],
        ['Post title', 'Post link', 'Posted by', 'Created date', 'Impressions', 'Clicks', 'Likes', 'Comments', 'Reposts'],
        ['First line\n\nMore text', 'https://www.linkedin.com/feed/update/urn:li:activity:1', 'Tara', '11/23/2026', 116, 12, 19, 1, 1],
        ['Bad link', 'javascript:alert(1)', 'X', '11/23/2026', 5, 0, 0, 0, 0],
      ],
    });
    const r = parseLinkedinFile(file);
    expect(r.kind).toBe('content');
    if (r.kind !== 'content') return;
    expect(r.start).toBe('2026-10-25');
    expect(r.end).toBe('2026-10-26');
    expect(r.days[0]).toEqual({ day: '2026-10-25', impressions: 91, uniqueImpressions: 47, clicks: 44, reactions: 9, comments: 0, reposts: 0 });
    // Only real LinkedIn links are kept.
    expect(r.posts).toHaveLength(1);
    expect(r.posts[0]).toMatchObject({ createdDay: '2026-11-23', impressions: 116, likes: 19 });
  });

  it('finds columns by name, whatever their order', () => {
    const r = parseLinkedinFile(
      xls({
        'New followers': [
          ['Total followers', 'Organic followers', 'Date'],
          [23, 23, '10/25/2026'],
        ],
        Location: [
          ['Location', 'Total followers'],
          ['London Area, United Kingdom, United Kingdom', 1377],
        ],
      })
    );
    expect(r.kind).toBe('followers');
    if (r.kind !== 'followers') return;
    expect(r.days).toEqual([{ day: '2026-10-25', newFollowers: 23 }]);
    expect(r.audience[0]).toEqual({ dimension: 'location', name: 'London Area, United Kingdom, United Kingdom', value: 1377 });
  });

  it('reads a visitors export', () => {
    const r = parseLinkedinFile(
      xls({ 'Visitor metrics': [['Date', 'Total page views (total)', 'Total unique visitors (total)'], ['11/01/2026', 27, 17]] })
    );
    expect(r).toMatchObject({ kind: 'visitors', days: [{ day: '2026-11-01', pageViews: 27, uniqueVisitors: 17 }] });
  });

  it('refuses other spreadsheets and junk with plain messages', () => {
    expect(() => parseLinkedinFile(xls({ Sheet1: [['Name', 'Age'], ['A', 1]] }))).toThrow(/LinkedIn page export/);
    expect(() => parseLinkedinFile(xls({ Metrics: [['Date', 'Something else']] }))).toThrow(LinkedinFileError);
    expect(() => parseLinkedinFile(xls({ 'New followers': [['Date', 'Total followers'], ['not a date', 3]] }))).toThrow(/no dated rows/);
  });

  it('parses LinkedIn dates strictly', () => {
    expect(parseLinkedinDate('10/25/2026')).toBe('2026-10-25');
    expect(parseLinkedinDate('2026-10-25')).toBe('2026-10-25');
    expect(parseLinkedinDate('02/30/2026')).toBeNull();
    expect(parseLinkedinDate('25/10/2026')).toBeNull();
    expect(parseLinkedinDate(46320)).toBe('2026-10-25'); // Excel date number
  });

  it('tidies place names and post titles', () => {
    expect(tidyPlace('London Area, United Kingdom, United Kingdom')).toBe('London Area, United Kingdom');
    expect(postHeadline('\nFamily life doesn’t pause.\n\nRead more')).toBe('Family life doesn’t pause.');
    expect(postHeadline('x'.repeat(200), 20)).toHaveLength(20);
  });
});

describe('LinkedIn coverage', () => {
  const days = (from: string, to: string) => {
    const out = new Set<string>();
    for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) out.add(new Date(t).toISOString().slice(0, 10));
    return out;
  };
  const now = Date.UTC(2026, 10, 25, 10);

  it('compares last week when both weeks are uploaded', () => {
    const c = coverageFor(getMarketingPeriod('last_week', now), days('2026-10-25', '2026-11-23'));
    expect(c.current).toEqual({ start: '2026-11-16', end: '2026-11-22' });
    expect(c.previous).toEqual({ start: '2026-11-09', end: '2026-11-15' });
    expect(c.complete).toBe(true);
  });

  it('trims to the uploaded days and does not compare without an earlier upload', () => {
    const c = coverageFor(getMarketingPeriod('30d', now), days('2026-10-25', '2026-11-23'));
    expect(c.current).toEqual({ start: '2026-10-27', end: '2026-11-23' });
    expect(c.complete).toBe(false);
    expect(c.previous).toBeNull();
  });

  it('never compares running totals, and reports holes', () => {
    const covered = days('2026-11-07', '2026-11-23');
    covered.delete('2026-11-12');
    const c = coverageFor(getMarketingPeriod('since_launch', now), covered);
    expect(c.previous).toBeNull();
    expect(c.gaps).toBe(1);
  });

  it('has no figures when nothing is uploaded for the period', () => {
    expect(coverageFor(getMarketingPeriod('last_week', now), days('2026-10-01', '2026-10-20')).current).toBeNull();
  });
});

describe('Google search helpers', () => {
  const now = Date.UTC(2026, 10, 25, 10);

  it('ends two days ago and cuts the earlier window to match', () => {
    const w = searchWindows(getMarketingPeriod('custom', now, { from: '2026-11-16', to: '2026-11-25' }), now);
    expect(w.current).toEqual({ start: '2026-11-16', end: '2026-11-23' });
    expect(w.previous).toEqual({ start: '2026-11-06', end: '2026-11-13' });
    expect(w.lagNote).toContain('16–23 November 2026');
  });

  it('leaves complete past periods alone, and has nothing for the last two days', () => {
    expect(searchWindows(getMarketingPeriod('last_week', now), now)).toMatchObject({
      current: { start: '2026-11-16', end: '2026-11-22' },
      lagNote: null,
    });
    expect(searchWindows(getMarketingPeriod('custom', now, { from: '2026-11-24', to: '2026-11-25' }), now).current).toBeNull();
  });

  it('builds a case-insensitive pattern for the brand terms, escaping symbols', () => {
    expect(brandRegex(['blckbx', 'blck bx', 'a.b'])).toBe('(?i)(blckbx|blck bx|a\\.b)');
  });

  it('labels pages readably', () => {
    expect(pageLabel('https://blckbx.co.uk/')).toBe('Home page');
    expect(pageLabel('https://www.blckbx.co.uk/blog/gifts/')).toBe('/blog/gifts');
    expect(pageLabel('https://activitiesinlondon.blckbx.co.uk/activity/a92f3dc7-762b-4fba-ba20-c0872fb6b6ed')).toBe(
      'Activities in London: activity a92f3dc7'
    );
    expect(pageLabel('https://activitiesinlondon.blckbx.co.uk/activity/183')).toBe('Activities in London: activity 183');
  });
});

describe('Google search scope', () => {
  it('defaults to the main website, matching the launch-day baseline', async () => {
    const { parseSearchScope, MAIN_SITE_PREFIX } = await import('@/lib/marketing/search');
    expect(parseSearchScope(null)).toBe('main');
    expect(parseSearchScope('all')).toBe('all');
    expect(parseSearchScope('nonsense')).toBe('main');
    // "contains https://blckbx.co.uk/" matches the main site but no subdomain.
    expect('https://blckbx.co.uk/services/'.includes(MAIN_SITE_PREFIX)).toBe(true);
    expect('https://activitiesinlondon.blckbx.co.uk/activity/1'.includes(MAIN_SITE_PREFIX)).toBe(false);
    expect('https://blog.blckbx.co.uk/x'.includes(MAIN_SITE_PREFIX)).toBe(false);
  });
});
