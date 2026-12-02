import { describe, expect, it } from 'vitest';
import { getRanges, parseRange, pctChange } from '@/lib/dateRange';

describe('parseRange', () => {
  it('accepts 7, 28, 90 and falls back to 28', () => {
    expect(parseRange('7')).toBe(7);
    expect(parseRange('28')).toBe(28);
    expect(parseRange('90')).toBe(90);
    expect(parseRange('13')).toBe(28);
    expect(parseRange(null)).toBe(28);
  });
});

describe('getRanges', () => {
  const now = Date.UTC(2026, 9, 24); // 2026-10-24

  it('produces equal-length current and previous periods', () => {
    for (const days of [7, 28, 90] as const) {
      const r = getRanges(days, now);
      const dayMs = 86_400_000;
      const len = (p: { start: string; end: string }) =>
        (Date.parse(`${p.end}T00:00:00Z`) - Date.parse(`${p.start}T00:00:00Z`)) / dayMs + 1;
      expect(len(r.posthog.current)).toBe(days);
      expect(len(r.posthog.previous)).toBe(days);
      expect(len(r.gsc.current)).toBe(days);
      expect(len(r.gsc.previous)).toBe(days);
    }
  });

  it('keeps periods contiguous (previous ends the day before current starts)', () => {
    const r = getRanges(28, now);
    const dayAfterPrevEnd = new Date(Date.parse(`${r.posthog.previous.end}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(r.posthog.current.start).toBe(dayAfterPrevEnd);
  });

  it('ends GSC windows two days back (data lag)', () => {
    const r = getRanges(28, now);
    expect(r.gsc.current.end).toBe('2026-10-22');
    expect(r.posthog.current.end).toBe('2026-10-24');
  });
});

describe('pctChange', () => {
  it('computes fractional change and null for zero base', () => {
    expect(pctChange(150, 100)).toBeCloseTo(0.5);
    expect(pctChange(0, 0)).toBeNull();
  });
});
