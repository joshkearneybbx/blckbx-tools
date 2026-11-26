import { loadReportData, REPORT_SECTIONS, reportFileName, type ReportSection } from '@/lib/report/data';
import { renderReport } from '@/lib/report/render';
import { getMarketingPeriod, parseCustomRange, parsePeriodKey } from '@/lib/marketing/period';
import { parseTrendMetric } from '@/lib/marketing/trendPoints';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_NOTES = 2000;

/** Same-origin requests from the dashboard's own pages, or Tools requests with a sign-in token (checked in proxy.ts). */
function allowed(request: Request): boolean {
  if (request.headers.get('authorization')) return true;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (request.headers.get('host') ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

/** Builds the A4 PDF report for a period. Body: { period, from?, to?, include[], trendMetric, notes }. */
export async function POST(request: Request) {
  if (!allowed(request)) return Response.json({ error: 'Reports must be requested from the dashboard.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: 'Choose what to include in the report.' }, { status: 400 });

  const key = parsePeriodKey(typeof body.period === 'string' ? body.period : null);
  const range = key === 'custom' ? parseCustomRange(String(body.from ?? ''), String(body.to ?? '')) : null;
  if (key === 'custom' && !range) return Response.json({ error: 'Choose a valid start and end date.' }, { status: 400 });
  const period = getMarketingPeriod(key, Date.now(), range);

  const include = Array.isArray(body.include)
    ? REPORT_SECTIONS.filter((s) => (body.include as unknown[]).includes(s))
    : [...REPORT_SECTIONS];
  const notes = typeof body.notes === 'string' ? body.notes.replace(/\r\n/g, '\n').slice(0, MAX_NOTES) : '';
  const trendMetric = parseTrendMetric(typeof body.trendMetric === 'string' ? body.trendMetric : null);

  try {
    const data = await loadReportData({ period, include: include as ReportSection[], trendMetric, notes });
    const pdf = await renderReport(data);
    return new Response(pdf as BodyInit, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${reportFileName(period)}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[report]', err);
    return Response.json({ error: "The report couldn't be made just now. Try again in a moment." }, { status: 500 });
  }
}
