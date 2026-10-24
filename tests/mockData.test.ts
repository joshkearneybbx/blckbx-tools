import { beforeAll, describe, expect, it } from 'vitest';

/**
 * Build-order step 1: the helpers must return data. In mock mode they read
 * the real GSC export fixture; live-mode credentials are checked in the
 * morning runbook instead (needs real PostHog/Search Console access).
 */
beforeAll(() => {
  process.env.MOCK_DATA = '1';
});

describe('gscQuery (mock mode returns data)', () => {
  it('returns daily rows for a window', async () => {
    const { gscQuery } = await import('@/lib/gsc');
    const rows = await gscQuery({
      dimensions: ['date'],
      period: { start: '2026-10-01', end: '2026-10-14' },
    });
    expect(rows.length).toBe(14);
    expect(rows[0].keys[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('returns query rows scaled to the window', async () => {
    const { gscQuery } = await import('@/lib/gsc');
    const rows = await gscQuery({
      dimensions: ['query'],
      period: { start: '2026-10-01', end: '2026-10-14' },
    });
    expect(rows.length).toBeGreaterThan(10);
    expect(rows[0].keys[0].length).toBeGreaterThan(0);
    expect(rows.every((r) => r.clicks >= 0 && r.impressions >= 0)).toBe(true);
  });

  it('filters page rows by contains', async () => {
    const { gscQuery } = await import('@/lib/gsc');
    const rows = await gscQuery({
      dimensions: ['page'],
      filters: [{ dimension: 'page', operator: 'contains', expression: '/blog/' }],
      period: { start: '2026-09-01', end: '2026-09-28' },
    });
    expect(rows.length).toBeGreaterThan(3);
    expect(rows.every((r) => r.keys[0].toLowerCase().includes('/blog/'))).toBe(true);
  });

  it('KPI totals expose current, previous and a sparkline', async () => {
    const { getGscKpis } = await import('@/lib/gsc');
    const kpis = await getGscKpis(28);
    expect(kpis.current.clicks).toBeGreaterThanOrEqual(0);
    expect(kpis.previous).toBeDefined();
    expect(kpis.current.spark.length).toBe(28);
    expect(kpis.range.days).toBe(28);
  });
});

describe('PostHog panels (mock mode return data)', () => {
  it('KPIs cover both periods with sparks', async () => {
    const { getPosthogKpis } = await import('@/lib/posthog');
    const kpis = await getPosthogKpis(28);
    expect(kpis.current.visitors).toBeGreaterThan(0);
    expect(kpis.previous.visitors).toBeGreaterThan(0);
    expect(kpis.current.spark.visitors.length).toBe(28);
    expect(kpis.current.signups).toBeGreaterThanOrEqual(0);
  });

  it('channel mix classifies one row per channel', async () => {
    const { getChannels } = await import('@/lib/posthog');
    const { rows } = await getChannels(28);
    expect(rows.map((r) => r.channel).sort()).toEqual(
      ['AI assistants', 'Direct', 'Email', 'Organic search', 'Paid', 'Referral', 'Social'].sort()
    );
  });

  it('funnel returns steps and a largest drop', async () => {
    const { getFunnel } = await import('@/lib/posthog');
    const f = await getFunnel(28);
    expect(f.current.steps).toHaveLength(4);
    expect(f.current.largestDrop).not.toBeNull();
  });

  it('AI referrals handle zero traffic without errors', async () => {
    const { mockAiReferrals } = await import('@/lib/mock/posthogMock');
    const period = { start: '2020-01-01', end: '2020-01-07' };
    const r = mockAiReferrals(period, period);
    expect(Array.isArray(r.current.byAssistant)).toBe(true);
    expect(r.current.trend.length).toBe(7);
  });

  it('blog analytics joins fixture data and reports unmatched paths', async () => {
    const { getBlogAnalytics } = await import('@/lib/blog');
    const result = await getBlogAnalytics(28);
    expect(result.rows.length).toBeGreaterThan(5);
    expect(result.summary.signupsFromBlogReaders).toBeGreaterThanOrEqual(0);
    expect(result.unmatched.length).toBeGreaterThan(0);
    expect(result.unmatched.every((u) => u.sources.length > 0)).toBe(true);
  });
});
