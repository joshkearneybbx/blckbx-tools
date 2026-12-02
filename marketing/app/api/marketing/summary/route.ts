import { loadSummary } from '@/lib/marketing/sources';
import { failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** The Overview headline and one or two factual sentences. */
export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  try {
    return Response.json({ period, ...(await loadSummary(period)) });
  } catch (err) {
    return failure('the summary', err);
  }
}
