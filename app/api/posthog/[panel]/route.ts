import { channelArg, panelError, rangeArg } from '@/lib/args';
import { getAiReferrals, getChannels, getFunnel, getPosthogKpis, getPosthogTraffic } from '@/lib/posthog';
import { getBlogAnalytics } from '@/lib/blog';

/** PostHog panels refresh at most every 5 minutes. */
export const revalidate = 300;

export async function GET(request: Request, context: { params: Promise<{ panel: string }> }) {
  const { panel } = await context.params;
  const url = new URL(request.url);
  const range = rangeArg(url);
  const channel = channelArg(url);

  try {
    switch (panel) {
      case 'kpis':
        return Response.json(await getPosthogKpis(range, channel));
      case 'traffic':
        return Response.json(await getPosthogTraffic(range, channel));
      case 'channels':
        return Response.json(await getChannels(range));
      case 'funnel':
        return Response.json(await getFunnel(range));
      case 'ai-referrals':
        return Response.json(await getAiReferrals(range));
      case 'blog-analytics':
        return Response.json(await getBlogAnalytics(range, channel));
      default:
        return Response.json({ error: `Unknown panel "${panel}"` }, { status: 404 });
    }
  } catch (err) {
    return panelError('PostHog', panel, err);
  }
}
