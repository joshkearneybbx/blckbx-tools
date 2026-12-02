import 'server-only';
import { getEnv } from '../env';
import { getBlckbookDataStart, getBlckbookSignupsByMonth } from '../blckbook';
import { getBrevoContactsByMonth, getBrevoDataStart } from '../brevo';
import { formatCount, formatDateLong } from './compare';
import { trendMonths } from './period';
import { buildTrendPoints, TREND_METRICS, type TrendMetric, type TrendResponse } from './trendPoints';
import { getWebsiteDataStart, getWebsiteMonthly, websiteConfig, websiteUnavailableReason } from './website';


/** Whole months from one YYYY-MM-DD to another's month. */
function monthsBetween(from: string, to: string): number {
  return (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
}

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
    // Email contacts go back to when BlckBx started using Brevo (January 2026), not just six months.
    const since = (await getBrevoDataStart()) ?? start;
    const longMonths = trendMonths(Math.max(6, monthsBetween(since, months[months.length - 1].start)), now);
    const { months: counts, bulkDays } = await getBrevoContactsByMonth(longMonths[0].start);
    return {
      ...head,
      connected: true,
      points: buildTrendPoints(longMonths, counts, since),
      notes: [
        `Every new Brevo contact since Brevo was first used, on ${formatDateLong(since)}. Contacts deleted since are not included.`,
        ...bulkDays.map(
          (b) => `${formatDateLong(b.day)}: ${formatCount(b.contacts)} contacts were added on one day, which looks like a list being imported rather than people signing up.`
        ),
      ],
    };
  }

  const reason = websiteUnavailableReason();
  if (reason) return { ...head, connected: false, reason };
  const [dataStart, counts] = await Promise.all([getWebsiteDataStart(), getWebsiteMonthly(metric, start, end)]);
  // Months before the new website went live are the old site's: shown as no data, not 0.
  const launchDay = websiteConfig().launchDate;
  const since = dataStart && dataStart > launchDay ? dataStart : launchDay;
  return {
    ...head,
    connected: true,
    points: buildTrendPoints(months, counts, since),
    notes: [
      metric === 'members' ? 'People who reached a payment-successful page on the new website.' : 'People who reached an enquiry thank-you page on the new website.',
      'Months before the new website went live on 27 November 2026 are the old site and are not shown.',
    ],
  };
}
