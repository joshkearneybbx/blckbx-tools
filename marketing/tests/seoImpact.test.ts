import { describe, expect, it } from 'vitest';
import { evaluateImpact, hasOverlappingChanges, type ImpactMetrics } from '@/lib/seoImpact';

const metrics = (over: Partial<ImpactMetrics>): ImpactMetrics => ({
  clicks: 0,
  impressions: 500,
  ctr: 0.02,
  position: 10,
  pageviews: 0,
  visitors: 100,
  signups: 2,
  conversionRate: 0.02,
  ...over,
});

describe('evaluateImpact (spec 11.3 thresholds)', () => {
  it('shows partial verdicts while the 28-day window fills', () => {
    const r = evaluateImpact(metrics({ clicks: 100 }), metrics({ clicks: 130 }), 'clicks', 10);
    expect(r.partial).toBe(true);
    expect(r.verdict).toBe('Improved');
  });

  it('shows Measuring while there is not enough data yet', () => {
    const r = evaluateImpact(metrics({ impressions: 20 }), metrics({ impressions: 30 }), 'clicks', 10);
    expect(r.verdict).toBe('Measuring');
    expect(r.partial).toBe(true);
  });

  it('shows Not enough data once the window has passed with low volume', () => {
    const r = evaluateImpact(metrics({ impressions: 20 }), metrics({ impressions: 30 }), 'clicks', 32);
    expect(r.verdict).toBe('Not enough data');
    expect(r.partial).toBe(false);
  });

  it('improves on >10% uplift in the target metric with enough volume', () => {
    const r = evaluateImpact(metrics({ clicks: 100 }), metrics({ clicks: 130 }), 'clicks', 32);
    expect(r.verdict).toBe('Improved');
    expect(r.changePct).toBeCloseTo(0.3);
    expect(r.partial).toBe(false);
  });

  it('is Worse on >10% drop', () => {
    const r = evaluateImpact(metrics({ clicks: 100 }), metrics({ clicks: 80 }), 'clicks', 32);
    expect(r.verdict).toBe('Worse');
  });

  it('is No clear change inside ±10%', () => {
    const r = evaluateImpact(metrics({ clicks: 100 }), metrics({ clicks: 105 }), 'clicks', 32);
    expect(r.verdict).toBe('No clear change');
  });

  it('treats lower position as improvement', () => {
    const r = evaluateImpact(metrics({ position: 12 }), metrics({ position: 10 }), 'position', 32);
    expect(r.verdict).toBe('Improved');
  });

  it('needs 100 impressions in both periods for GSC metrics', () => {
    const r = evaluateImpact(metrics({ impressions: 60 }), metrics({ impressions: 500 }), 'clicks', 32);
    expect(r.verdict).toBe('Not enough data');
  });

  it('needs 50 visitors in both periods for PostHog metrics', () => {
    const r = evaluateImpact(
      metrics({ visitors: 30, conversionRate: 0.02 }),
      metrics({ visitors: 100, conversionRate: 0.05 }),
      'conversion_rate',
      32
    );
    expect(r.verdict).toBe('Not enough data');
  });

  it('marks partial results before the full window passes', () => {
    const r = evaluateImpact(metrics({ clicks: 100 }), metrics({ clicks: 130 }), 'clicks', 15);
    expect(r.partial).toBe(true);
    expect(r.verdict).toBe('Improved');
  });
});

describe('hasOverlappingChanges', () => {
  const day = (s: string) => s;
  const others = [
    { pagePath: '/blog/post-a', shippedAt: day('2026-10-01') },
    { pagePath: '/blog/post-a', shippedAt: day('2026-08-01') },
    { pagePath: '/blog/post-b', shippedAt: day('2026-10-02') },
  ];
  it('flags same-page changes within 28 days', () => {
    expect(hasOverlappingChanges({ pagePath: '/blog/post-a', shippedAt: '2026-10-20' }, others)).toBe(true);
  });
  it('does not flag changes more than 28 days apart or other pages', () => {
    expect(hasOverlappingChanges({ pagePath: '/blog/post-a', shippedAt: '2026-11-05' }, others)).toBe(false);
    expect(hasOverlappingChanges({ pagePath: '/blog/post-c', shippedAt: '2026-10-20' }, others)).toBe(false);
  });
});
