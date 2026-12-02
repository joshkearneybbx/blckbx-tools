import { loadTrend } from '@/lib/marketing/sources';
import { failure } from '@/lib/marketing/respond';
import { parseTrendMetric } from '@/lib/marketing/trendPoints';

export const dynamic = 'force-dynamic';

/** One sign-up measure per month: six completed months plus this month so far. */
export async function GET(request: Request) {
  const metric = parseTrendMetric(new URL(request.url).searchParams.get('metric'));
  try {
    return Response.json(await loadTrend(metric));
  } catch (err) {
    return failure('the sign-up history', err);
  }
}
