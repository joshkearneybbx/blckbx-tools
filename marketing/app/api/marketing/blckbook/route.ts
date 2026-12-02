import { loadBlckbook } from '@/lib/marketing/sources';
import { failure, periodFrom } from '@/lib/marketing/respond';
import { isDemoMode } from '@/lib/marketing/demo';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  try {
    return Response.json({ period, demo: isDemoMode(), ...(await loadBlckbook(period)) });
  } catch (err) {
    return failure('BlckBook', err);
  }
}
