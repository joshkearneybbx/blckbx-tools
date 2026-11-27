import 'server-only';
import { getEnv } from '../env';
import { getBlckbookDataStart, getBlckbookSignupsByMonth } from '../blckbook';
import { getBrevoContactsByMonth } from '../brevo';
import { trendMonths } from './period';
import { buildTrendPoints, TREND_METRICS, type TrendMetric, type TrendResponse } from './trendPoints';
import { getWebsiteDataStart, getWebsiteMonthly, websiteUnavailableReason } from './website';


/** Six completed months plus the current month so far, for one sign-up measure. */
export async function getTrend(metric: TrendMetric, now: number = Date.now()): Promise<TrendResponse> {
  const env = getEnv();
  const meta = TREND_METRICS.find((m) => m.key === metric)!;
  const head = { metric, label: meta.label, unit: meta.unit };
  const months = trendMonths(6, now);
  const start = months[0].start;
  const end = months[months.length - 1].end;

  if (metric === 'blckbook') {
    if (!env.blckbook.available) return { ...head, connected: false, reason: "BlckBook isn't connected yet." };
    const [since, counts] = await Promise.all([getBlckbookDataStart(), getBlckbookSignupsByMonth(start, end)]);
    return {
      ...head,
      connected: true,
      points: buildTrendPoints(months, counts, since),
      notes: ['New accounts only. Members signing in again are not counted.'],
    };
  }

  if (metric === 'newsletter') {
    if (!env.brevo.available) return { ...head, connected: false, reason: "Brevo isn't connected yet." };
    const counts = await getBrevoContactsByMonth(start);
    return {
      ...head,
      connected: true,
      points: buildTrendPoints(months, counts, null),
      notes: ['Counts every new Brevo contact. Contacts deleted since are not included.'],
    };
  }

  const reason = websiteUnavailableReason();
  if (reason) return { ...head, connected: false, reason };
  const [since, counts] = await Promise.all([getWebsiteDataStart(), getWebsiteMonthly(metric, start, end)]);
  return {
    ...head,
    connected: true,
    points: buildTrendPoints(months, counts, since),
    notes: [metric === 'members' ? 'People who reached the payment-successful page.' : 'People who reached the enquiry thank-you page.'],
  };
}
