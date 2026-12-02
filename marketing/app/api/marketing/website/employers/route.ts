import { getEmployerReport } from '@/lib/marketing/employers';
import { websiteUnavailableReason } from '@/lib/marketing/website';
import { isDemoMode } from '@/lib/marketing/demo';
import { cached, failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Visits and new members per employer joining page, for the chosen dates in full. */
export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  if (isDemoMode()) return Response.json({ connected: false, reason: 'Not available with example numbers.', period });
  const reason = websiteUnavailableReason();
  if (reason) return Response.json({ connected: false, reason, period });
  try {
    const { start, end } = period.current;
    const report = await cached(`website:employers:${start}:${end}`, () => getEmployerReport(period.current));
    return Response.json({ connected: true, period, ...report });
  } catch (err) {
    return failure('the employer joining pages', err);
  }
}
