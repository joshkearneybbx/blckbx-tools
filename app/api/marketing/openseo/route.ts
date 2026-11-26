import { getOpenSeoOverview } from '@/lib/openseo';
import { cached, failure } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Tracked keyword positions and the latest site audit from OpenSEO (free, read-only tools). */
export async function GET() {
  try {
    return Response.json(await cached('openseo:overview', () => getOpenSeoOverview()));
  } catch (err) {
    return failure('OpenSEO', err);
  }
}
