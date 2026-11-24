import { getEnv } from '@/lib/env';
import { getCampaignReport, listSentCampaigns } from '@/lib/brevo';
import { cached, failure } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Recent sent campaigns plus the full report for one (default: the latest). */
export async function GET(request: Request) {
  if (!getEnv().brevo.available) return Response.json({ connected: false });
  const url = new URL(request.url);
  const fresh = url.searchParams.get('fresh') === '1';
  try {
    const campaigns = await cached('brevo:campaigns', () => listSentCampaigns(12), fresh);
    const requested = Number(url.searchParams.get('campaign'));
    const id = Number.isInteger(requested) && campaigns.some((c) => c.id === requested) ? requested : campaigns[0]?.id;
    const report = id ? await cached(`brevo:report:${id}`, () => getCampaignReport(id), fresh) : null;
    return Response.json({ connected: true, campaigns, report });
  } catch (err) {
    return failure('Brevo', err);
  }
}
