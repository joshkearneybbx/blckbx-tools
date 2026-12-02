import { panelError, rangeArg } from '@/lib/args';
import { getGscPages } from '@/lib/gsc';
import { getOpenSeoOverview } from '@/lib/openseo';
import { getTopPages } from '@/lib/posthog';
import { normalizePath } from '@/lib/paths';
import { buildScorecard } from '@/lib/scorecard';
import { getEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/**
 * Page-by-page scorecard. Search Console is required; OpenSEO and PostHog are
 * optional and reported as "not connected" (never as zero) when unavailable.
 */
export async function GET(request: Request) {
  const range = rangeArg(new URL(request.url));
  try {
    const [gsc, openseo, posthog] = await Promise.all([
      getGscPages(range),
      getOpenSeoOverview().catch(() => null),
      getTopPages(range).catch(() => null),
    ]);
    const posthogByPath =
      posthog?.state === 'ok'
        ? new Map(posthog.rows.map((r) => [normalizePath(r.path), { visitors: r.visitors, ctaClicks: r.ctaClicks }]))
        : null;
    const hosts = getEnv().websiteHosts;
    const rows = buildScorecard(gsc.rows, openseo?.audit?.byPath ?? null, posthogByPath, hosts, gsc.range.compare);
    return Response.json({
      rows,
      sources: { openseo: Boolean(openseo?.audit), posthog: Boolean(posthogByPath) },
      compare: gsc.range.compare,
      note: 'Google figures run about two days behind. Main website pages only, not other BlckBx sites such as Activities in London.',
    });
  } catch (err) {
    return panelError('Scorecard', 'pages', err);
  }
}
