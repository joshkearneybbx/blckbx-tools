import { describe, expect, it } from 'vitest';
import { joinBlogData, type BlogJoinInputs } from '@/lib/blog';

function inputs(overrides: Partial<BlogJoinInputs> = {}): BlogJoinInputs {
  const post = (path: string) => ({
    path,
    title: path,
    publishedAt: '2026-09-01',
  });
  return {
    posts: [
      post('/blog/post-a'),
      post('/blog/post-b'),
      post('/blog/post-c'),
      post('/blog/post-d'),
      post('/blog/post-e'),
      post('/blog/post-no-posthog'), // in sitemap+GSC but missing from PostHog
    ],
    gsc: new Map([
      ['/blog/post-a', { clicks: 100, impressions: 5000, ctr: 0.02, position: 8 }],
      ['/blog/post-b', { clicks: 80, impressions: 4000, ctr: 0.02, position: 9 }],
      ['/blog/post-c', { clicks: 60, impressions: 3000, ctr: 0.02, position: 11 }],
      ['/blog/post-d', { clicks: 40, impressions: 2000, ctr: 0.02, position: 12 }],
      ['/blog/post-e', { clicks: 20, impressions: 1000, ctr: 0.02, position: 14 }],
      ['/blog/post-no-posthog', { clicks: 10, impressions: 500, ctr: 0.02, position: 15 }],
      ['/blog/post-gsc-only', { clicks: 5, impressions: 200, ctr: 0.02, position: 20 }],
    ]),
    posthog: new Map([
      [
        '/blog/post-a',
        { path: '/blog/post-a', pageviews: 500, readers: 300, avgTimeOnPageSeconds: 90, signupsFromReaders: 6 },
      ],
      [
        '/blog/post-b',
        { path: '/blog/post-b', pageviews: 400, readers: 250, avgTimeOnPageSeconds: 75, signupsFromReaders: 5 },
      ],
      [
        '/blog/post-c',
        { path: '/blog/post-c', pageviews: 300, readers: 200, avgTimeOnPageSeconds: 60, signupsFromReaders: 4 },
      ],
      [
        '/blog/post-d',
        { path: '/blog/post-d', pageviews: 200, readers: 150, avgTimeOnPageSeconds: 45, signupsFromReaders: 3 },
      ],
      [
        '/blog/post-e',
        { path: '/blog/post-e', pageviews: 100, readers: 80, avgTimeOnPageSeconds: 30, signupsFromReaders: 2 },
      ],
      [
        '/blog/post-ph-only',
        { path: '/blog/post-ph-only', pageviews: 50, readers: 40, avgTimeOnPageSeconds: null, signupsFromReaders: 1 },
      ],
    ]),
    totalOrganicClicks: 1000,
    totalSignups: 100,
    posthogAvailable: true,
    postsPublishedInPeriod: 2,
    ...overrides,
  };
}

describe('joinBlogData (spec 5.7 join rule)', () => {
  const result = joinBlogData(inputs());

  it('joins the five known posts across all three sources', () => {
    const rows = new Map(result.rows.map((r) => [r.path, r]));
    for (const p of ['/blog/post-a', '/blog/post-b', '/blog/post-c', '/blog/post-d', '/blog/post-e']) {
      const row = rows.get(p);
      expect(row, p).toBeDefined();
      expect(row!.organicClicks, p).toBeGreaterThan(0);
      expect(row!.readers, p).toBeGreaterThan(0);
      expect(row!.readerToSignupRate, p).toBeCloseTo(row!.signupsFromReaders! / row!.readers!);
    }
  });

  it('sorts rows by organic clicks descending', () => {
    const clicks = result.rows.map((r) => r.organicClicks ?? -1);
    expect(clicks).toEqual([...clicks].sort((a, b) => b - a));
  });

  it('logs unmatched paths with the sources they appear in', () => {
    const byPath = new Map(result.unmatched.map((u) => [u.path, u.sources]));
    expect(byPath.get('/blog/post-no-posthog')?.sort()).toEqual(['gsc', 'sitemap']);
    expect(byPath.get('/blog/post-gsc-only')).toEqual(['gsc']);
    expect(byPath.get('/blog/post-ph-only')).toEqual(['posthog']);
    expect(byPath.has('/blog/post-a')).toBe(false);
  });

  it('still returns rows for one-sided paths with nulls for the missing side', () => {
    const phOnly = result.rows.find((r) => r.path === '/blog/post-ph-only');
    expect(phOnly!.organicClicks).toBeNull();
    expect(phOnly!.pageviews).toBe(50);
    const gscOnly = result.rows.find((r) => r.path === '/blog/post-gsc-only');
    expect(gscOnly!.readers).toBeNull();
  });

  it('keeps PostHog summary metrics unavailable when that source failed', () => {
    const unavailable = joinBlogData(inputs({ posthogAvailable: false, totalSignups: null, posthog: new Map() }));
    expect(unavailable.summary.signupsFromBlogReaders).toBeNull();
    expect(unavailable.summary.blogShareOfSignups).toBeNull();
    expect(unavailable.rows.find((r) => r.path === '/blog/post-a')?.pageviews).toBeNull();
  });

  it('computes the summary cards', () => {
    const blogClicks = 100 + 80 + 60 + 40 + 20 + 10 + 5;
    expect(result.summary.blogShareOfOrganicClicks).toBeCloseTo(blogClicks / 1000);
    expect(result.summary.postsPublishedInPeriod).toBe(2);
    expect(result.summary.signupsFromBlogReaders).toBe(6 + 5 + 4 + 3 + 2 + 1);
    expect(result.summary.blogShareOfSignups).toBeCloseTo(21 / 100);
  });
});
