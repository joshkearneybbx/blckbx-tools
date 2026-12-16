import { getPartnershipReport } from '@/lib/marketing/partnerships';
import { websiteUnavailableReason } from '@/lib/marketing/website';
import { isDemoMode } from '@/lib/marketing/demo';
import { cached, failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Visits, new members and enquiries from each partner company's tracking link, for the chosen dates. */
export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  if (isDemoMode()) return Response.json({ connected: false, reason: 'Not available with example numbers.', period });
  const reason = websiteUnavailableReason();
  if (reason) return Response.json({ connected: false, reason, period });
  try {
    const { start, end } = period.current;
    const report = await cached(`website:partnerships:${start}:${end}`, () => getPartnershipReport(period.current));
    return Response.json({ connected: true, period, ...report });
  } catch (err) {
    return failure('the partner links', err);
  }
}
