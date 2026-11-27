import { panelError, rangeArg } from '@/lib/args';
import { MAIN_SITE_PREFIX } from '@/lib/marketing/search';
import { getGscCountries, getGscKpis, getGscPages, getGscQueries, getGscTraffic } from '@/lib/gsc';

/** Search Console panels refresh at most every hour. */
export const revalidate = 3600;

export async function GET(request: Request, context: { params: Promise<{ panel: string }> }) {
  const { panel } = await context.params;
  const url = new URL(request.url);
  const range = rangeArg(url);
  // With the shared period picker, follow the Google tab's view: main website unless scope=all.
  const site = url.searchParams.has('period') && url.searchParams.get('scope') !== 'all' ? { pageContains: MAIN_SITE_PREFIX } : {};

  try {
    switch (panel) {
      case 'kpis':
        return Response.json(await getGscKpis(range));
      case 'traffic':
        return Response.json(await getGscTraffic(range));
      case 'queries':
        return Response.json(await getGscQueries(range, site));
      case 'countries':
        return Response.json(await getGscCountries(range, site));
      case 'pages':
        return Response.json(await getGscPages(range, site));
      default:
        return Response.json({ error: `Unknown panel "${panel}"` }, { status: 404 });
    }
  } catch (err) {
    return panelError('Search Console', panel, err);
  }
}
