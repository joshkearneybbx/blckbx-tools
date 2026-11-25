import { loadSignupLines } from '@/lib/marketing/sources';
import { periodFrom } from '@/lib/marketing/respond';
import { isDemoMode } from '@/lib/marketing/demo';

export const dynamic = 'force-dynamic';

/** Every kind of sign-up, each loaded on its own. People can appear in more than one line. */
export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  return Response.json({ period, demo: isDemoMode(), lines: await loadSignupLines(period) });
}
