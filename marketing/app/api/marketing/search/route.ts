import { getSearchReport, parseSearchScope } from '@/lib/marketing/search';
import { cached, failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Google search for the selected period (Search Console). scope=main (default, blckbx.co.uk) or all. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const period = periodFrom(url);
  const scope = parseSearchScope(url.searchParams.get('scope'));
  try {
    const key = `search:${scope}:${period.current.start}:${period.current.end}:${period.comparable ? period.previous.start : '-'}`;
    return Response.json({ period, ...(await cached(key, () => getSearchReport(period, Date.now(), scope))) });
  } catch (err) {
    return failure('Google search figures', err);
  }
}
