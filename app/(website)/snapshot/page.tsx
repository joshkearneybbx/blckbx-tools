'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Panel } from '@/components/Panel';
import { usePanel } from '@/components/usePanel';
import { TrafficChart, type ShipMarker, type TrafficPoint } from '@/components/TrafficChart';
import { Change, NotTrackedStat, Notice, PageIntro, RangePicker, RatingBadge, SourceStatus, Stat, useHealth, websiteTracked } from '@/components/ui';
import type { ScorecardRow } from '@/lib/scorecard';
import type { OpenSeoOverview } from '@/lib/openseo';

interface GscKpis {
  current: { clicks: number; impressions: number; ctr: number; position: number };
  previous: { clicks: number; impressions: number; ctr: number; position: number };
}
interface PosthogKpis { current: { visitors: number }; previous: { visitors: number } }
type Interactions = { state: 'not_tracked' } | { state: 'ok'; events: { event: string; count: number; previous: number }[] };

/** The original dashboard home: Google numbers, pages needing attention and top ideas. */
export default function SnapshotPage() {
  const [range, setRange] = useState(28);
  const health = useHealth();
  const tracked = websiteTracked(health);

  const gsc = usePanel<GscKpis>('/api/gsc/kpis', range, null);
  const gscTraffic = usePanel<{ current: { daily: { date: string; clicks: number; impressions: number }[] } }>('/api/gsc/traffic', range, null);
  const visitors = usePanel<PosthogKpis>(tracked ? '/api/posthog/kpis' : '/api/health', range, null);
  const interactions = usePanel<Interactions>(tracked ? '/api/posthog/interactions' : '/api/health', range, null);
  const scorecard = usePanel<{ rows: ScorecardRow[] }>('/api/scorecard', range, null);
  const openseo = usePanel<OpenSeoOverview>(health?.openseoConfigured ? '/api/openseo' : '/api/health', 0, null);
  const changes = usePanel<{ changes: { shipped_at?: string; shippedAt?: string; page_path?: string; pagePath?: string; summary: string }[] }>('/api/seo-changes?limit=50', 0, null);

  const points: TrafficPoint[] = (gscTraffic.data?.current.daily ?? []).map((d) => ({ date: d.date, visitors: null, organicClicks: d.clicks, impressions: d.impressions }));
  const markers: ShipMarker[] = (changes.data?.changes ?? [])
    .filter((c) => (c.page_path ?? c.pagePath) === '*')
    .slice(0, 10)
    .map((c) => ({ date: String(c.shipped_at ?? c.shippedAt).slice(0, 10), label: c.summary }));

  const enquiries = interactions.data?.state === 'ok' ? interactions.data.events.find((e) => e.event === 'enquiry_submitted') : undefined;
  const urgentIssues = openseo.data?.audit?.summary.filter((s) => s.severity === 'critical').reduce((n, s) => n + s.count, 0);
  const needsAttention = (scorecard.data?.rows ?? []).filter((r) => r.rating === 'attention').slice(0, 5);

  return (
    <div className="space-y-6">
      <PageIntro eyebrow="Website" title="Google and page health" controls={<RangePicker range={range} onRange={setRange} />}>
        The last {range} days compared with the {range} days before. Google figures run about two days behind and include every blckbx.co.uk subdomain (such as activitiesinlondon).
      </PageIntro>

      <SourceStatus health={health} />
      {health?.mockGsc && <Notice>Search Console is showing demo data, not live figures.</Notice>}

      <section aria-label="Headline numbers" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {gsc.data ? (
          <>
            <Stat label="Visits from Google" value={gsc.data.current.clicks} source="Search Console" help="Times someone clicked through to the website from a Google search." change={<Change current={gsc.data.current.clicks} previous={gsc.data.previous.clicks} />} />
            <Stat label="Times shown on Google" value={gsc.data.current.impressions} source="Search Console" help="How often a website page appeared in someone's Google results." change={<Change current={gsc.data.current.impressions} previous={gsc.data.previous.impressions} />} />
            <Stat label="Average Google position" value={gsc.data.current.position.toFixed(1)} source="Search Console" help="1 is the top result. Lower is better; 1–10 is page one." change={<Change current={gsc.data.current.position} previous={gsc.data.previous.position} lowerIsBetter />} />
          </>
        ) : (
          <Panel title="Google numbers" source="Search Console" loading={gsc.loading} error={gsc.error} onRetry={gsc.retry}>{null}</Panel>
        )}
        {tracked && visitors.data?.current ? (
          <Stat label="Website visitors" value={visitors.data.current.visitors} source="PostHog" help="Different people who viewed at least one page." change={<Change current={visitors.data.current.visitors} previous={visitors.data.previous.visitors} />} />
        ) : (
          <NotTrackedStat label="Website visitors" source="PostHog" help="Appears once the website's PostHog project is connected." />
        )}
        {enquiries ? (
          <Stat label="Enquiries sent" value={enquiries.count} source="PostHog" help="People who reached the enquiry thank-you page." change={<Change current={enquiries.count} previous={enquiries.previous} />} />
        ) : (
          <NotTrackedStat label="Enquiries sent" source="PostHog" help="Appears once enquiry tracking is added to the website." />
        )}
        {urgentIssues != null ? (
          <Stat label="Urgent website issues" value={urgentIssues} source="OpenSEO" help="Problems from the latest OpenSEO health check that can hurt Google rankings." />
        ) : (
          <NotTrackedStat label="Urgent website issues" source="OpenSEO" help={health?.openseoConfigured ? openseo.data?.auditMessage ?? 'Run a health check in OpenSEO.' : 'Appears once OpenSEO is connected.'} />
        )}
      </section>

      <Panel title="Visits from Google over time" source="Search Console" note="Dots mark site-wide changes from the change log." loading={gscTraffic.loading} error={gscTraffic.error} onRetry={gscTraffic.retry}>
        {gscTraffic.data && <TrafficChart points={points} markers={markers} showGscSeries />}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Pages that need attention" source="What's working" loading={scorecard.loading} error={scorecard.error} onRetry={scorecard.retry}>
          {needsAttention.length === 0 ? (
            <p className="body-copy">Nothing flagged right now.</p>
          ) : (
            <ul className="space-y-3">
              {needsAttention.map((r) => (
                <li key={r.path} className="text-sm">
                  <div className="flex flex-wrap items-center gap-2"><RatingBadge rating={r.rating} /><span className="font-medium text-[#1d1c1a]">{r.path}</span></div>
                  <p className="mt-0.5 text-[#706c67]">{r.reasons.join(' · ')}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/working" className="link mt-4 inline-block text-sm">See every page →</Link>
        </Panel>

        <Panel title="Things to try next" source="Ideas">
          <TopIdeas />
        </Panel>
      </div>
    </div>
  );
}

function TopIdeas() {
  const { data, error, loading, retry } = usePanel<{ opportunities: { id: string; title: string; hypothesis: string }[] }>('/api/opportunities?limit=3&status=open', 0, null);
  if (loading) return <p className="text-sm text-[#706c67]">Loading…</p>;
  if (error) return <p className="text-sm text-[#b73e38]">Ideas could not be loaded. <button type="button" onClick={retry} className="link">Try again</button></p>;
  const items = data?.opportunities ?? [];
  return (
    <>
      {items.length === 0 ? (
        <p className="body-copy">No open ideas yet.</p>
      ) : (
        <ol className="list-decimal space-y-3 pl-5 text-sm">
          {items.map((o) => (
            <li key={o.id}>
              <span className="font-medium text-[#1d1c1a]">{o.title}</span>
              <p className="mt-0.5 text-[#706c67]">{o.hypothesis}</p>
            </li>
          ))}
        </ol>
      )}
      <Link href="/backlog" className="link mt-4 inline-block text-sm">See all ideas →</Link>
    </>
  );
}
