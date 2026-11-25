import { getSearchReport } from '@/lib/marketing/search';
import { cached, failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Google search for the selected period (Search Console). */
export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  try {
    const key = `search:${period.current.start}:${period.current.end}:${period.comparable ? period.previous.start : '-'}`;
    return Response.json({ period, ...(await cached(key, () => getSearchReport(period))) });
  } catch (err) {
    return failure('Google search figures', err);
  }
}
