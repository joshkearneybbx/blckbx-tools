'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Panel } from '@/components/Panel';
import { usePanel } from '@/components/usePanel';
import { KpiCard } from '@/components/KpiCard';
import { TrafficChart, type ShipMarker, type TrafficPoint } from '@/components/TrafficChart';
import { ChannelMix } from '@/components/ChannelMix';
import { Funnel, type FunnelData } from '@/components/Funnel';
import { AiReferrals, type AiReferralsData } from '@/components/AiReferrals';
import { QueryTable, type QueryRowData } from '@/components/QueryTable';
import { BlogSummary, type BlogSummaryData } from '@/components/BlogSummary';
import { BlogTable, type BlogRowData } from '@/components/BlogTable';
import { DateRangeSelector } from '@/components/DateRangeSelector';
import type { Channel } from '@/lib/types';

interface PosthogKpis {
  current: {
    visitors: number;
    signups: number;
    conversion: number;
    spark: { visitors: { date: string; value: number }[]; signups: { date: string; value: number }[] };
  };
  previous: { visitors: number; signups: number; conversion: number };
}

interface GscKpis {
  current: { clicks: number; impressions: number; ctr: number; position: number; spark: { date: string; value: number }[] };
  previous: { clicks: number; impressions: number; ctr: number; position: number };
}

interface GscQueryPanel {
  rows: (QueryRowData & { prevClicks: number })[];
  range: { days: number; note: string };
}

interface BlogPanel {
  rows: BlogRowData[];
  summary: BlogSummaryData;
  unmatched: { path: string; sources: string[] }[];
}

interface HealthInfo {
  mockPosthog: boolean;
  mockGsc: boolean;
  posthogAvailable: boolean;
  gscAvailable: boolean;
  dbAvailable: boolean;
  conversionEvent: string;
  brandTerms: string[];
}

interface ChangeSummary {
  id: string;
  shipped_at: string;
  page_path: string;
  summary: string;
  target_metric: string;
  result: string | null;
}

export default function DashboardPage() {
  const [range, setRange] = useState(28);
  const [channel, setChannel] = useState<Channel | null>(null);

  const health = usePanel<HealthInfo>('/api/health', range, null);
  const phKpis = usePanel<PosthogKpis>('/api/posthog/kpis', range, channel);
  const gscKpis = usePanel<GscKpis>('/api/gsc/kpis', range, null);
  const phTraffic = usePanel<{ current: { daily: { date: string; visitors: number }[] } }>('/api/posthog/traffic', range, channel);
  const gscTraffic = usePanel<{ current: { daily: { date: string; clicks: number }[] } }>('/api/gsc/traffic', range, null);
  const channels = usePanel<{ rows: { channel: Channel; sessions: number; previousSessions: number }[] }>('/api/posthog/channels', range, null);
  const funnel = usePanel<{ current: FunnelData; previous: FunnelData }>('/api/posthog/funnel', range, null);
  const ai = usePanel<{ current: AiReferralsData; previous: AiReferralsData }>('/api/posthog/ai-referrals', range, null);
  const queries = usePanel<GscQueryPanel>('/api/gsc/queries', range, null);
  const blog = usePanel<BlogPanel>('/api/posthog/blog-analytics', range, channel);
  const changes = usePanel<{ changes: ChangeSummary[] }>('/api/seo-changes?limit=50', range, null);

  const brandTerms = health.data?.brandTerms ?? ['blckbx'];

  // Merge the two traffic series on date.
  const trafficPoints: TrafficPoint[] = (() => {
    const byDate = new Map<string, TrafficPoint>();
    for (const d of phTraffic.data?.current.daily ?? []) {
      byDate.set(d.date, { date: d.date, visitors: d.visitors, organicClicks: null });
    }
    for (const d of gscTraffic.data?.current.daily ?? []) {
      const existing = byDate.get(d.date);
      if (existing) existing.organicClicks = d.clicks;
      else byDate.set(d.date, { date: d.date, visitors: null, organicClicks: d.clicks });
    }
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  })();

  const markers: ShipMarker[] = (changes.data?.changes ?? [])
    .filter((c) => c.page_path === '*')
    .slice(0, 10)
    .map((c) => ({ date: c.shipped_at.slice(0, 10), label: c.summary }));

  const changesByPath = new Map((changes.data?.changes ?? []).map((c) => [c.page_path, c]));

  const queryRows: QueryRowData[] = (queries.data?.rows ?? []).map((r) => ({
    ...r,
    clicksChange: r.prevClicks != null ? r.clicks - r.prevClicks : null,
  }));

  const showGscSeries = !channel || channel === 'Organic search';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="pre-heading">Overview</p>
          <h1 className="heading-1 mt-1">Growth dashboard</h1>
          <p className="body-copy mt-2 max-w-xl">
            Are we growing, what do people search for, which posts convert, and are AI assistants sending
            visitors?
          </p>
        </div>
        <DateRangeSelector range={range} onRange={setRange} channel={channel} onChannel={setChannel} />
      </div>

      {(health.data?.mockPosthog || health.data?.mockGsc) && (
        <div
          role="status"
          className="px-4 py-3 text-sm text-[#404040]"
          style={{ background: 'var(--wash)', borderLeft: '3px solid var(--taupe)' }}
        >
          <strong className="text-[#171717]">Mock data mode.</strong>{' '}
          PostHog: <strong>{health.data.mockPosthog ? 'mock' : 'live'}</strong> · Search Console:{' '}
          <strong>{health.data.mockGsc ? 'mock' : 'live'}</strong>. Mocked sources show realistic sample
          data (organic numbers are from the real GSC export). Add credentials to{' '}
          <code className="border border-[#e7e5e4] bg-white px-1">.env.local</code> and clear that
          source&apos;s <code className="border border-[#e7e5e4] bg-white px-1">MOCK_</code> flag to go live.
        </div>
      )}

      {/* KPI row: each card fails independently */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {phKpis.error ? (
          <div className="col-span-2">
            <Panel title="Visitors, signups, conversion" source="PostHog" loading={false} error={phKpis.error} onRetry={phKpis.retry}>
              {null}
            </Panel>
          </div>
        ) : (
          phKpis.data && (
            <>
              <KpiCard
                label="Visitors"
                value={phKpis.data.current.visitors}
                previous={phKpis.data.previous.visitors}
                format="number"
                spark={phKpis.data.current.spark.visitors}
                source="PostHog"
              />
              <KpiCard
                label="Signups"
                value={phKpis.data.current.signups}
                previous={phKpis.data.previous.signups}
                format="number"
                spark={phKpis.data.current.spark.signups}
                source="PostHog"
              />
              <KpiCard
                label="Conversion"
                value={phKpis.data.current.conversion}
                previous={phKpis.data.previous.conversion}
                format="pct"
                spark={phKpis.data.current.spark.signups}
                source="PostHog"
              />
            </>
          )
        )}
        {gscKpis.error ? (
          <Panel title="Organic clicks" source="Search Console" loading={false} error={gscKpis.error} onRetry={gscKpis.retry}>
            {null}
          </Panel>
        ) : (
          gscKpis.data && (
            <KpiCard
              label="Organic clicks"
              value={gscKpis.data.current.clicks}
              previous={gscKpis.data.previous.clicks}
              format="number"
              spark={gscKpis.data.current.spark}
              source="GSC"
            />
          )
        )}
        {phKpis.loading && !phKpis.data && !phKpis.error && (
          <>
            <Panel title="Visitors" source="PostHog" loading>
              {null}
            </Panel>
            <Panel title="Signups" source="PostHog" loading>
              {null}
            </Panel>
            <Panel title="Conversion" source="PostHog" loading>
              {null}
            </Panel>
          </>
        )}
      </div>

      <Panel
        title="Traffic"
        source={showGscSeries ? 'PostHog + Search Console' : 'PostHog'}
        note={showGscSeries ? 'Search Console data lags about two days.' : undefined}
        loading={phTraffic.loading}
        error={phTraffic.error ?? gscTraffic.error}
        onRetry={() => {
          phTraffic.retry();
          gscTraffic.retry();
        }}
      >
        <TrafficChart points={trafficPoints} markers={markers} showGscSeries={showGscSeries && !!gscTraffic.data} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Channel mix" source="PostHog" loading={channels.loading} error={channels.error} onRetry={channels.retry}>
          {channels.data && (
            <ChannelMix rows={channels.data.rows} selected={channel} onSelect={setChannel} />
          )}
        </Panel>
        <Panel title="Signup funnel" source="PostHog" loading={funnel.loading} error={funnel.error} onRetry={funnel.retry}>
          {funnel.data && <Funnel current={funnel.data.current} previous={funnel.data.previous} />}
        </Panel>
      </div>

      <Panel
        title="AI assistant referrals"
        source="PostHog"
        loading={ai.loading}
        error={ai.error}
        onRetry={ai.retry}
      >
        {ai.data && <AiReferrals current={ai.data.current} previous={ai.data.previous} />}
      </Panel>

      <Panel
        title="Top search queries"
        source="Search Console"
        note={queries.data?.range.note}
        loading={queries.loading}
        error={queries.error}
        onRetry={queries.retry}
      >
        {queries.data && <QueryTable rows={queryRows} brandTerms={brandTerms} lastChanges={{}} />}
      </Panel>

      <Panel
        title="Blog analysis"
        source="PostHog + Search Console + sitemap"
        loading={blog.loading}
        error={blog.error}
        onRetry={blog.retry}
      >
        {blog.data && (
          <>
            <BlogSummary summary={blog.data.summary} />
            <BlogTable
              rows={blog.data.rows.map((r) => ({
                ...r,
                lastChange: changesByPath.get(r.path)
                  ? {
                      summary: changesByPath.get(r.path)!.summary,
                      result: changesByPath.get(r.path)!.result,
                    }
                  : null,
              }))}
              unmatched={blog.data.unmatched}
            />
          </>
        )}
      </Panel>

      <Panel title="Top 3 things to try next" source="Backlog" loading={false} error={undefined}>
        <TopOpportunities />
      </Panel>

      <p className="text-sm text-[#696969]">
        Everything here is read-only. Logged changes appear on the{' '}
        <Link href="/changes" className="link">
          change log
        </Link>
        , ideas on the{' '}
        <Link href="/backlog" className="link">
          backlog
        </Link>
        .
      </p>
    </div>
  );
}

function TopOpportunities() {
  const { data, error, loading, retry } = usePanel<{
    opportunities: { id: string; title: string; score: number; hypothesis: string }[];
  }>('/api/opportunities?limit=3&status=open', 28, null);
  if (loading) return <p className="text-sm text-[#696969]">Loading…</p>;
  if (error)
    return (
      <div className="text-sm text-[#b91c1c]">
        Backlog could not be loaded.{' '}
        <button type="button" onClick={retry} className="link">
          Retry
        </button>
      </div>
    );
  const items = data?.opportunities ?? [];
  if (items.length === 0)
    return <p className="body-copy">No open opportunities yet. Run the nightly job or add one manually.</p>;
  return (
    <ul className="diamond space-y-3">
      {items.map((o) => (
        <li key={o.id} className="compact">
          <span className="font-medium text-[#171717]">{o.title}</span>
          <span className="pre-heading-sm ml-2 border border-[#e7e5e4] px-1.5 py-0.5">score {o.score}</span>
          <p className="mt-0.5 text-sm text-[#696969]">{o.hypothesis}</p>
        </li>
      ))}
    </ul>
  );
}
