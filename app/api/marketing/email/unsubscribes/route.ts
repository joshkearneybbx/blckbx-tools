import { getEnv } from '@/lib/env';
import { getCampaignUnsubscribers, listSentCampaigns } from '@/lib/brevo';
import { cached, failure } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Who unsubscribed from a campaign, and from which lists. Only for recent sent campaigns. */
export async function GET(request: Request) {
  if (!getEnv().brevo.available) return Response.json({ connected: false });
  const id = Number(new URL(request.url).searchParams.get('campaign'));
  try {
    const campaigns = await cached('brevo:campaigns', () => listSentCampaigns(12));
    if (!campaigns.some((c) => c.id === id)) {
      return Response.json({ error: 'Pick one of the recent campaigns.' }, { status: 400 });
    }
    const people = await cached(`brevo:unsubs:${id}`, () => getCampaignUnsubscribers(id));
    return Response.json({ connected: true, people });
  } catch (err) {
    return failure('Brevo', err);
  }
}
