import { describe, expect, it } from 'vitest';
import { reportFileName, withoutPeople, type ReportData } from '@/lib/report/data';
import { renderReport } from '@/lib/report/render';
import { demoBlckbook, demoCampaignReport, DEMO_CAMPAIGNS, demoTrend, demoWebsite } from '@/lib/marketing/demo';
import { getMarketingPeriod, compared } from '@/lib/marketing/period';

const NOW = Date.UTC(2026, 10, 26, 12);

describe('report file names', () => {
  it('uses the month for a calendar month and exact dates otherwise', () => {
    expect(reportFileName(getMarketingPeriod('last_month', NOW))).toBe('blckbx-marketing-2026-10.pdf');
    expect(reportFileName(getMarketingPeriod('last_week', NOW))).toBe('blckbx-marketing-2026-11-16-to-2026-11-22.pdf');
    expect(reportFileName(getMarketingPeriod('custom', NOW, { from: '2026-11-01', to: '2026-11-10' }))).toBe(
      'blckbx-marketing-2026-11-01-to-2026-11-10.pdf'
    );
  });
});

describe('no personal data in reports', () => {
  it('removes BlckBook member rows', () => {
    const p = getMarketingPeriod('last_month', NOW);
    const b = withoutPeople(demoBlckbook(p));
    expect(b.connected && b.topMembers).toEqual([]);
  });
});

function sample(overrides: Partial<ReportData> = {}): ReportData {
  const period = getMarketingPeriod('last_month', NOW);
  return {
    period,
    include: ['website', 'email', 'blckbook'],
    trendMetric: 'members',
    notes: 'A note from the team.',
    generatedAt: new Date(NOW).toISOString(),
    summary: { state: 'ok', data: { headline: 'A month of growth.', sentences: ['New paying members rose from 15 to 18.'], tone: 'good' } },
    signups: {
      state: 'ok',
      data: [
        { key: 'members', label: 'New paying members', source: 'paid on the website', status: 'ok', count: compared(18, 15) },
        { key: 'newsletter', label: 'New email contacts', source: 'Brevo', status: 'not_connected', message: "Brevo isn't connected yet." },
      ],
    },
    trend: { state: 'ok', data: demoTrend('members', NOW) },
    website: { state: 'ok', data: demoWebsite() },
    email: { state: 'ok', data: { connected: true, campaigns: DEMO_CAMPAIGNS, report: demoCampaignReport(903), previousReport: demoCampaignReport(902) } },
    blckbook: { state: 'ok', data: withoutPeople(demoBlckbook(period)) },
    demo: false,
    ...overrides,
  };
}

const pageCount = (pdf: Uint8Array) => (Buffer.from(pdf).toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;

describe('PDF report', () => {
  it('renders an A4 PDF with a summary page and channel pages', async () => {
    const pdf = await renderReport(sample());
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe('%PDF-');
    expect(pageCount(pdf)).toBeGreaterThanOrEqual(2);
    expect(Buffer.from(pdf).toString('latin1')).toMatch(/\/MediaBox \[0 0 595\.2[0-9]* 841\.8[0-9]*\]/);
  }, 30_000);

  it('still renders when sources failed or are missing', async () => {
    const pdf = await renderReport(
      sample({ summary: { state: 'error' }, trend: { state: 'error' }, website: { state: 'error' }, email: { state: 'ok', data: { connected: false } }, include: ['website', 'email'], notes: '' })
    );
    expect(pageCount(pdf)).toBeGreaterThanOrEqual(2);
  }, 30_000);
});
