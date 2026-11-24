import { panelError } from '@/lib/args';
import { getOpenSeoOverview } from '@/lib/openseo';

export const dynamic = 'force-dynamic';

/** Free, read-only OpenSEO summary: website health check and tracked keyword positions. */
export async function GET() {
  try {
    return Response.json(await getOpenSeoOverview());
  } catch (err) {
    return panelError('OpenSEO', 'overview', err);
  }
}
