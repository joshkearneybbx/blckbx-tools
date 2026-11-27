import { windowsFromPeriod } from '@/lib/args';
import { getVisitorsReport } from '@/lib/marketing/visitors';
import { websiteUnavailableReason } from '@/lib/marketing/website';
import { isDemoMode } from '@/lib/marketing/demo';
import { cached, failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Pages, clicks and places for the new website, for the shared period. */
export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  if (isDemoMode()) return Response.json({ connected: false, reason: 'Not available with example numbers.', period });
  const reason = websiteUnavailableReason();
  if (reason) return Response.json({ connected: false, reason, period });
  const w = windowsFromPeriod(period);
  if (!w.days) return Response.json({ connected: true, beforeLaunch: true, period });
  try {
    const { start, end } = period.current;
    const report = await cached(`website:visitors:${start}:${end}:${w.compare}`, () => getVisitorsReport(w));
    return Response.json({ connected: true, beforeLaunch: false, period, ...report });
  } catch (err) {
    return failure('the visitor details', err);
  }
}
