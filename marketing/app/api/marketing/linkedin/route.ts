import { isDbAvailable } from '@/lib/db/client';
import { getLinkedinReport } from '@/lib/linkedin/report';
import { failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** LinkedIn figures from uploaded exports. Not cached: uploads should show straight away. */
export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  if (!isDbAvailable()) {
    return Response.json({ period, connected: false, reason: "LinkedIn uploads need the dashboard's database, which isn't set up." });
  }
  try {
    return Response.json({ period, ...(await getLinkedinReport(period)) });
  } catch (err) {
    return failure('LinkedIn figures', err);
  }
}
