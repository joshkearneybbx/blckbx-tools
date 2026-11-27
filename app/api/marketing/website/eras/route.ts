import { getWebsiteEras, websiteUnavailableReason } from '@/lib/marketing/website';
import { OLD_SITE_BASELINE } from '@/lib/marketing/baseline';
import { isDemoMode } from '@/lib/marketing/demo';
import { cached, failure } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** The old website's last 28 days next to the new website so far, plus the recorded launch-day baseline. */
export async function GET() {
  const reason = isDemoMode() ? null : websiteUnavailableReason();
  if (reason) return Response.json({ connected: false, reason, baseline: OLD_SITE_BASELINE });
  if (isDemoMode()) return Response.json({ connected: false, reason: 'Not available with example numbers.', baseline: OLD_SITE_BASELINE });
  try {
    return Response.json({ connected: true, eras: await cached('website:eras', () => getWebsiteEras()), baseline: OLD_SITE_BASELINE });
  } catch (err) {
    return failure('the old and new website figures', err);
  }
}
