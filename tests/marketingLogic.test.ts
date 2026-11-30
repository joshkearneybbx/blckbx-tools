import { describe, expect, it } from 'vitest';
import {
  describeCountChange,
  describePositionChange,
  describeRateChange,
  formatDuration,
  formatPercent,
  NO_BASELINE,
} from '@/lib/marketing/compare';
import { formatRange, getMarketingPeriod, parsePeriodKey, trendMonths } from '@/lib/marketing/period';
import { buildMonthlySummary, type SummaryFact } from '@/lib/marketing/summary';
import { buildTrendPoints } from '@/lib/marketing/trendPoints';
import { coverageFor } from '@/lib/blckbook';

const opts = { compareLabel: 'September' };

describe('count comparisons', () => {
  it('describes a rise with the previous value', () => {
    expect(describeCountChange(18, 15, opts)).toMatchObject({
      movement: 'up',
      tone: 'good',
      headline: 'Up 20%',
      context: 'on September (15)',
    });
  });

  it('describes a fall, with one decimal below 10%', () => {
    expect(describeCountChange(3290, 3420, opts)).toMatchObject({ movement: 'down', tone: 'bad', headline: 'Down 3.8%' });
  });

  it('never shows an infinite percentage from a zero baseline', () => {
    expect(describeCountChange(5, 0, opts)).toMatchObject({ headline: 'Up from 0', movement: 'up' });
    expect(describeCountChange(0, 0, opts)).toMatchObject({ headline: 'No change', tone: 'neutral' });
  });

  it('says there is nothing to compare when the baseline is missing', () => {
    expect(describeCountChange(5, null, opts)).toMatchObject({ movement: 'none', headline: NO_BASELINE, tone: 'neutral' });
  });

  it('treats a fall as good news when lower is better (unsubscribes)', () => {
    expect(describeCountChange(3, 4, { ...opts, favourable: 'lower' })).toMatchObject({ movement: 'down', tone: 'good' });
    expect(describeCountChange(5, 4, { ...opts, favourable: 'lower' })).toMatchObject({ movement: 'up', tone: 'bad' });
  });

  it('keeps tiny changes neutral', () => {
    expect(describeCountChange(10001, 10000, opts)).toMatchObject({ movement: 'same', tone: 'neutral', headline: 'No change' });
  });
});

describe('rate comparisons', () => {
  it('uses percentage points, spelled out', () => {
    expect(describeRateChange(0.084, 0.063, { compareLabel: 'the previous email' })).toMatchObject({
      headline: 'Up 2.1 percentage points',
      context: 'from 6.3% on the previous email',
      tone: 'good',
    });
  });

  it('a higher unsubscribe rate is bad', () => {
    expect(describeRateChange(0.004, 0.003, { compareLabel: 'x', favourable: 'lower' }).tone).toBe('bad');
  });

  it('singular point and no change', () => {
    expect(describeRateChange(0.5, 0.49, opts).headline).toBe('Up 1 percentage point');
    expect(describeRateChange(0.5, 0.5004, opts).headline).toBe('No change');
  });
});

describe('position comparisons', () => {
  it('a lower position number is an improvement, in places', () => {
    expect(describePositionChange(7.2, 8.4, opts)).toMatchObject({ movement: 'up', tone: 'good', headline: 'Up 1.2 places' });
    expect(describePositionChange(9, 8, opts)).toMatchObject({ movement: 'down', tone: 'bad', headline: 'Down 1 place' });
  });
});

describe('formatting', () => {
  it('formats percentages and durations', () => {
    expect(formatPercent(0.56)).toBe('56%');
    expect(formatPercent(0.084)).toBe('8.4%');
    expect(formatPercent(0.0004)).toBe('<0.1%');
    expect(formatPercent(null)).toBe('–');
    expect(formatDuration(186)).toBe('3 min 6 sec');
  });

  it('formats date ranges', () => {
    expect(formatRange({ start: '2026-10-01', end: '2026-10-31' })).toBe('1–31 October 2026');
    expect(formatRange({ start: '2026-10-26', end: '2026-11-24' })).toBe('26 October – 24 November 2026');
    expect(formatRange({ start: '2026-12-01', end: '2027-01-03' })).toBe('1 December 2026 – 3 January 2027');
  });
});

describe('periods', () => {
  it('defaults to since launch', () => {
    expect(parsePeriodKey(undefined)).toBe('since_launch');
  });

  it('last month shows exact dates and is complete', () => {
    const p = getMarketingPeriod('last_month', Date.UTC(2026, 10, 25, 10));
    expect(p.rangeText).toBe('1–31 October 2026');
    expect(p.compareRangeText).toBe('1–30 September 2026');
    expect(p.partial).toBe(false);
  });

  it('uses the UK date, not UTC, near midnight in summer', () => {
    // 23:30 UTC on 31 July is 00:30 on 1 August in London.
    const p = getMarketingPeriod('this_month', Date.UTC(2026, 6, 31, 23, 30));
    expect(p.current.start).toBe('2026-08-01');
    expect(p.partial).toBe(true);
  });

  it('builds six completed months plus the current one', () => {
    const months = trendMonths(6, Date.UTC(2026, 10, 25));
    expect(months.map((m) => m.short)).toEqual(['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']);
    expect(months.at(-1)).toMatchObject({ complete: false, end: '2026-11-25' });
    expect(months[0]).toMatchObject({ start: '2026-05-01', end: '2026-05-31', complete: true });
  });
});

describe('trend points', () => {
  const months = trendMonths(6, Date.UTC(2026, 10, 25));

  it('months before tracking began are missing, not zero', () => {
    const points = buildTrendPoints(months, new Map([['2026-11', 116]]), '2026-11-07');
    expect(points.slice(0, 6).every((p) => p.value === null)).toBe(true);
    expect(points[6]).toMatchObject({ value: 116, complete: false, note: 'Data starts 7 November' });
  });

  it('covered months without events are a real zero', () => {
    const points = buildTrendPoints(months, new Map([['2026-10', 4]]), null);
    expect(points[4].value).toBe(0);
    expect(points[5].value).toBe(4);
  });
});

describe('BlckBook coverage', () => {
  it('knows whether a window is before, across or after launch', () => {
    expect(coverageFor({ start: '2026-10-01', end: '2026-10-31' }, '2026-11-07')).toBe('none');
    expect(coverageFor({ start: '2026-10-26', end: '2026-11-24' }, '2026-11-07')).toBe('partial');
    expect(coverageFor({ start: '2026-11-08', end: '2026-11-24' }, '2026-11-07')).toBe('full');
    expect(coverageFor({ start: '2026-11-08', end: '2026-11-24' }, null)).toBe('none');
  });
});

describe('monthly summary', () => {
  const fact = (over: Partial<SummaryFact>): SummaryFact => ({
    id: 'x',
    subject: 'New paying members',
    subjectMid: 'new paying members',
    short: 'New members',
    statement: '18 people became paying members',
    kind: 'count',
    current: 18,
    previous: 15,
    favourable: 'higher',
    priority: 1,
    ...over,
  });
  const october = { key: 'last_month' as const, label: 'October 2026' };

  it('only calls it growth when several measures rose and none fell', () => {
    const s = buildMonthlySummary(
      [fact({}), fact({ id: 'v', subject: 'Website visitors', subjectMid: 'website visitors', current: 3420, previous: 3048, priority: 5 })],
      october
    );
    expect(s.tone).toBe('good');
    expect(s.headline).toBe('A month of growth.');
    expect(s.sentences[0]).toBe('New paying members rose from 15 to 18 and website visitors rose from 3,048 to 3,420.');
  });

  it('mixed results never get a positive headline', () => {
    const s = buildMonthlySummary(
      [
        fact({ id: 'v', subject: 'Website visitors', subjectMid: 'website visitors', current: 3420, previous: 3048, priority: 5 }),
        fact({
          id: 'e',
          kind: 'rate',
          subject: "The latest email's click rate",
          subjectMid: "the latest email's click rate",
          current: 0.05,
          previous: 0.08,
          priority: 7,
        }),
      ],
      october
    );
    expect(s.tone).toBe('mixed');
    expect(s.headline).toBe('A mixed month.');
    expect(s.sentences[0]).toBe("Website visitors rose from 3,048 to 3,420, while the latest email's click rate fell from 8% to 5%.");
  });

  it('a single comparable figure is named, not generalised', () => {
    const s = buildMonthlySummary([fact({ current: 12, previous: 15 })], october);
    expect(s.headline).toBe('New members down.');
    expect(s.tone).toBe('bad');
  });

  it('without baselines it states figures and says there is nothing to compare', () => {
    const s = buildMonthlySummary(
      [
        fact({ id: 'b', statement: 'BlckBook gained 116 new sign-ups', source: 'BlckBook', tail: '116 new sign-ups', current: 116, previous: null, priority: 3 }),
        fact({ id: 'bv', statement: 'BlckBook had 561 visitors', source: 'BlckBook', tail: '561 visitors', current: 561, previous: null, priority: 6 }),
        fact({ id: 'e', statement: '8.4% of people clicked the latest email', current: 0.084, previous: null, priority: 7 }),
      ],
      { key: '30d', label: 'Last 30 days' },
      ['the website', 'Brevo']
    );
    expect(s.tone).toBe('none');
    expect(s.headline).toBe('The last 30 days at a glance.');
    expect(s.sentences).toEqual([
      'BlckBook had 116 new sign-ups and 561 visitors.',
      '8.4% of people clicked the latest email.',
      'There are no earlier figures to compare with yet.',
    ]);
  });

  it('says what is missing when there is nothing at all', () => {
    const s = buildMonthlySummary([], october, ['the website', 'Brevo', 'BlckBook']);
    expect(s.headline).toBe('Nothing to report yet.');
    expect(s.sentences[0]).toBe("We're still waiting for the website, Brevo and BlckBook to be connected.");
  });

  it('small movements read as steady', () => {
    const s = buildMonthlySummary([fact({ current: 1000, previous: 995 }), fact({ id: 'z', current: 50, previous: 50, priority: 2 })], october);
    expect(s.tone).toBe('steady');
    expect(s.headline).toBe('A steady month.');
  });
});

describe('BlckBook page helpers', () => {
  it('builds every day of the period, null before tracking, today incomplete', async () => {
    const { buildDailyPoints } = await import('@/lib/marketing/daily');
    const rows = new Map([['2026-11-08', { visitors: 7 }]]);
    const points = buildDailyPoints({ start: '2026-11-06', end: '2026-11-09' }, ['visitors'] as const, rows, '2026-11-07', '2026-11-09');
    expect(points.map((p) => p.values.visitors)).toEqual([null, 0, 7, 0]);
    expect(points.map((p) => p.complete)).toEqual([true, true, true, false]);
    expect(points[2].short).toBe('8 Nov');
  });

  it('links a gift to the guide it was opened on, defaulting to the Christmas guide', async () => {
    const { giftLink } = await import('@/lib/blckbook');
    expect(giftLink('01ABC', '/collections/summer-guide/gifts/for-her')).toBe(
      'https://blckbook.app/collections/summer-guide?gift=entities%2F01ABC'
    );
    expect(giftLink('01ABC', '/collections/shared/xyz')).toContain('/collections/christmas-gift-guide-2026?gift=');
    expect(giftLink('01ABC', null)).toContain('/collections/christmas-gift-guide-2026?gift=');
  });

  it('gives members a stable code, not a rank', async () => {
    const { memberCode } = await import('@/lib/blckbook');
    expect(memberCode('0190a1b2-c3d4-7e8f-9a0b-1c2d3e4f98ed')).toBe('Member 98ED');
  });
});

describe('countOf', () => {
  it('uses the singular for exactly one', async () => {
    const { countOf } = await import('@/lib/marketing/compare');
    expect(countOf(1, 'person', 'people')).toBe('1 person');
    expect(countOf(0, 'person', 'people')).toBe('0 people');
    expect(countOf(1240, 'reader', 'readers')).toBe('1,240 readers');
    expect(countOf(null, 'reader', 'readers')).toBe('–');
  });
});

describe('since launch, last week and chosen dates', () => {
  const now = Date.UTC(2026, 10, 25, 10); // Wednesday 25 November 2026

  it('since launch runs from the launch date to today, with no comparison', async () => {
    const { getMarketingPeriod, LAUNCH_DATE } = await import('@/lib/marketing/period');
    const p = getMarketingPeriod('since_launch', now);
    expect(p.current).toEqual({ start: LAUNCH_DATE, end: '2026-11-25' });
    expect(p.comparable).toBe(false);
    expect(p.partial).toBe(true);
  });

  it('last week is the previous Monday to Sunday', async () => {
    const { getMarketingPeriod } = await import('@/lib/marketing/period');
    const p = getMarketingPeriod('last_week', now);
    expect(p.current).toEqual({ start: '2026-11-16', end: '2026-11-22' });
    expect(p.previous).toEqual({ start: '2026-11-09', end: '2026-11-15' });
    expect(p.rangeText).toBe('16–22 November 2026');
    // On a Monday, last week ended yesterday.
    expect(getMarketingPeriod('last_week', Date.UTC(2026, 10, 23, 10)).current).toEqual({ start: '2026-11-16', end: '2026-11-22' });
  });

  it('chosen dates compare with the same number of days before', async () => {
    const { getMarketingPeriod } = await import('@/lib/marketing/period');
    const p = getMarketingPeriod('custom', now, { from: '2026-11-10', to: '2026-11-19' });
    expect(p.current).toEqual({ start: '2026-11-10', end: '2026-11-19' });
    expect(p.previous).toEqual({ start: '2026-10-31', end: '2026-11-09' });
    expect(p.compareLabel).toBe('the 10 days before');
    expect(p.range).toEqual({ from: '2026-11-10', to: '2026-11-19' });
  });

  it('rejects impossible or reversed dates and caps the end at today', async () => {
    const { parseCustomRange, getMarketingPeriod, DEFAULT_PERIOD } = await import('@/lib/marketing/period');
    expect(parseCustomRange('2026-11-20', '2026-11-10', now)).toBeNull();
    expect(parseCustomRange('2026-02-30', '2026-03-10', now)).toBeNull();
    expect(parseCustomRange('nonsense', '2026-03-10', now)).toBeNull();
    expect(parseCustomRange('2019-12-31', '2026-01-10', now)).toBeNull();
    expect(parseCustomRange('2026-11-01', '2027-01-01', now)).toEqual({ from: '2026-11-01', to: '2026-11-25' });
    expect(getMarketingPeriod('custom', now, null).key).toBe(DEFAULT_PERIOD);
  });

  it('drops previous figures for running totals, keeping current values', async () => {
    const { withoutComparison, compared } = await import('@/lib/marketing/period');
    const out = withoutComparison({ visitors: compared(10, 8), shopThrough: { rate: 0.4, previousRate: 0.3 }, list: [compared(3, 1)], label: 'x' });
    expect(out.visitors).toEqual({ value: 10, previous: null, change: null });
    expect(out.shopThrough).toEqual({ rate: 0.4, previousRate: null });
    expect(out.list[0].previous).toBeNull();
    expect(out.label).toBe('x');
  });
});

describe('sign-ups by employer', () => {
  it('merges a firm\'s addresses, counts each person once, and credits unnamed payments to the firm visited', async () => {
    const { summariseEmployers } = await import('@/lib/marketing/employers');
    const r = summariseEmployers([
      { person: 'a', slug: 'cliffordchance', paid: false },
      { person: 'a', slug: 'cliffordchance', paid: true },
      { person: 'b', slug: 'cliffordchance', paid: false },
      { person: 'b', slug: 'mckinseyandcompany', paid: false },
      { person: 'c', slug: 'pwc', paid: false },
      { person: 'c', slug: 'paymentsuccessful', paid: true },
      { person: 'd', slug: 'paymentsuccessful', paid: true },
      { person: 'e', slug: 'asfasd', paid: false },
      { person: 'f', slug: 'termsconditions', paid: false },
      { person: 'g', slug: 'default', paid: true },
    ]);
    expect(r.rows.map((x) => [x.name, x.visited, x.members])).toEqual([
      ['Clifford Chance', 2, 1],
      ['PwC', 1, 1],
      ['McKinsey', 1, 0],
      ['General joining link (no firm)', 1, 1],
      ['Other addresses (tests or typos)', 1, 0],
    ]);
    expect(r.firmNotRecorded).toBe(1);
  });
});

describe('old website comparison', () => {
  it('stays off until switched on by hand', async () => {
    const { oldSiteComparisonOn } = await import('@/lib/marketing/launch');
    expect(oldSiteComparisonOn()).toBe(false);
  });
});

describe('email sends on the daily charts', () => {
  it('groups real sends by UK day and skips test sends', async () => {
    const { emailSendsByDay } = await import('@/lib/marketing/emailSends');
    const s = emailSendsByDay([
      { id: 1, name: 'a', subject: 'Gift guide', sentAt: '2026-11-13T18:43:35Z', stats: { delivered: 207, openRate: 0.5, clickRate: 0.1, unsubscribes: 0 } },
      { id: 2, name: 'b', subject: 'Gift guide', sentAt: '2026-11-13T18:52:15Z', stats: { delivered: 122, openRate: 0.5, clickRate: 0.1, unsubscribes: 0 } },
      { id: 3, name: 'c', subject: 'Test', sentAt: '2026-11-17T11:35:53Z', stats: { delivered: 1, openRate: 1, clickRate: 0, unsubscribes: 0 } },
      { id: 4, name: 'd', subject: 'Late night', sentAt: '2026-06-30T23:30:00Z', stats: { delivered: 50, openRate: 0.5, clickRate: 0.1, unsubscribes: 0 } },
    ]);
    expect(s).toEqual([
      { date: '2026-11-13', subjects: ['Gift guide'] },
      { date: '2026-07-01', subjects: ['Late night'] },
    ]);
  });
});
