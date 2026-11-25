'use client';

import { useState } from 'react';
import { Panel } from '@/components/Panel';
import { QueryTable, type QueryRowData } from '@/components/QueryTable';
import { usePanel } from '@/components/usePanel';
import { Change, Notice, PageIntro, RangePicker, Stat, useHealth } from '@/components/ui';
import type { OpenSeoOverview } from '@/lib/openseo';

interface GscKpis {
  current: { clicks: number; impressions: number; ctr: number; position: number };
  previous: { clicks: number; impressions: number; ctr: number; position: number };
}
interface QueryResponse { rows: (QueryRowData & { prevClicks: number })[]; range: { note: string } }
interface CountryResponse {
  rows: { code: string; name: string; clicks: number; impressions: number; ctr: number; prevClicks: number; prevImpressions: number }[];
  totals: { clicks: number; prevClicks: number };
  range: { note: string };
}
interface PageResponse { rows: { page: string; clicks: number; prevClicks: number; impressions: number; ctr: number; position: number }[] }

const SEVERITY_LABEL: Record<string, string> = { critical: 'Urgent', warning: 'Worth fixing', info: 'For information' };

export default function SearchPage() {
  const [range, setRange] = useState(28);
  const health = useHealth();
  const kpis = usePanel<GscKpis>('/api/gsc/kpis', range, null);
  const queries = usePanel<QueryResponse>('/api/gsc/queries', range, null);
  const pages = usePanel<PageResponse>('/api/gsc/pages', range, null);
  const countries = usePanel<CountryResponse>('/api/gsc/countries', range, null);
  const openseo = usePanel<OpenSeoOverview>(health?.openseoConfigured ? '/api/openseo' : '/api/health', 0, null);
  const queryRows = (queries.data?.rows ?? []).map((r) => ({ ...r, clicksChange: r.clicks - r.prevClicks }));

  return (
    <div className="space-y-6">
      <PageIntro eyebrow="Google search" title="All Google data" controls={<RangePicker range={range} onRange={setRange} />}>
        How people find the website on Google, which searches bring them, and what OpenSEO says to fix.
      </PageIntro>
      {health?.mockGsc && <Notice>Search Console is showing demo data, not live figures.</Notice>}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Google numbers">
        {kpis.data ? (
          <>
            <Stat label="Visits from Google" value={kpis.data.current.clicks} source="Search Console" help="Clicks from Google results to the website." change={<Change current={kpis.data.current.clicks} previous={kpis.data.previous.clicks} />} />
            <Stat label="Times shown on Google" value={kpis.data.current.impressions} source="Search Console" help="How often a page appeared in Google results." change={<Change current={kpis.data.current.impressions} previous={kpis.data.previous.impressions} />} />
            <Stat label="Click rate" value={`${(kpis.data.current.ctr * 100).toFixed(1)}%`} source="Search Console" help="Out of every 100 times shown, how many people clicked." change={<Change current={kpis.data.current.ctr} previous={kpis.data.previous.ctr} />} />
            <Stat label="Average position" value={kpis.data.current.position.toFixed(1)} source="Search Console" help="1 is the top result; 1–10 is page one." change={<Change current={kpis.data.current.position} previous={kpis.data.previous.position} lowerIsBetter />} />
          </>
        ) : (
          <Panel title="Google numbers" source="Search Console" loading={kpis.loading} error={kpis.error} onRetry={kpis.retry}>{null}</Panel>
        )}
      </section>

      <Panel title="What people searched for" source="Search Console" note={queries.data?.range.note} loading={queries.loading} error={queries.error} onRetry={queries.retry}>
        {queries.data && <QueryTable rows={queryRows} brandTerms={health?.brandTerms ?? ['blckbx']} lastChanges={{}} />}
      </Panel>

      <Panel title="Where people search from" source="Search Console · by country" note={countries.data?.range.note} loading={countries.loading} error={countries.error} onRetry={countries.retry}>
        {countries.data && (() => {
          const total = countries.data.totals.clicks;
          return (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="pre-heading-sm">{['Country', 'Visits from Google', 'Before', 'Times shown', 'Click rate', 'Share of visits'].map((h) => <th key={h} className="px-2 pb-2">{h}</th>)}</tr>
              </thead>
              <tbody>
                {countries.data.rows.slice(0, 12).map((r) => (
                  <tr key={r.code} className="border-t border-[#e4e0da]">
                    <td className="px-2 py-2 font-medium text-[#1d1c1a]">{r.name}</td>
                    <td className="px-2 py-2 tabular-nums">{r.clicks.toLocaleString('en-GB')}</td>
                    <td className="px-2 py-2 tabular-nums text-[#706c67]">{r.prevClicks.toLocaleString('en-GB')}</td>
                    <td className="px-2 py-2 tabular-nums">{r.impressions.toLocaleString('en-GB')}</td>
                    <td className="px-2 py-2 tabular-nums">{(r.ctr * 100).toFixed(1)}%</td>
                    <td className="px-2 py-2 tabular-nums">{total > 0 ? `${((r.clicks / total) * 100).toFixed(0)}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {countries.data.rows.length > 12 && <p className="mt-3 text-xs text-[#706c67]">Showing the top 12 of {countries.data.rows.length} countries by visits.</p>}
          </div>
          );
        })()}
      </Panel>

      <Panel title="Website health check" source="OpenSEO" note="From the latest OpenSEO site audit. Run a new audit in OpenSEO itself." loading={Boolean(health?.openseoConfigured) && openseo.loading} error={openseo.error} onRetry={openseo.retry}>
        {!health?.openseoConfigured ? (
          <p className="body-copy">OpenSEO isn&apos;t connected to the dashboard yet. Ask the dashboard admin to add the OpenSEO key.</p>
        ) : openseo.data?.audit ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {openseo.data.audit.summary.filter((s) => s.severity !== 'info').map((s) => (
                <span key={s.title} className="chip">{s.title}: <strong className="ml-1">{s.count}</strong></span>
              ))}
              {openseo.data.audit.summary.every((s) => s.severity === 'info') && <p className="body-copy">No urgent or worth-fixing issues found.</p>}
            </div>
            <ul className="space-y-3">
              {openseo.data.audit.topIssues.map((i, n) => (
                <li key={`${i.url}-${n}`} className="border-t border-[#e4e0da] pt-3 text-sm">
                  <p><span className="pre-heading-sm mr-2">{SEVERITY_LABEL[i.severity]}</span><span className="font-medium text-[#1d1c1a]">{i.title}</span></p>
                  {i.url && <a className="link break-all text-xs" href={i.url} target="_blank" rel="noreferrer">{i.url}</a>}
                  {i.howToFix && <p className="mt-1 text-[#706c67]">How to fix: {i.howToFix}</p>}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="body-copy">{openseo.data?.auditMessage ?? openseo.data?.message ?? 'No health check yet.'}</p>
        )}
      </Panel>

      <Panel title="Keyword positions" source="OpenSEO rank tracking" loading={Boolean(health?.openseoConfigured) && openseo.loading} error={openseo.error} onRetry={openseo.retry}>
        {!health?.openseoConfigured ? (
          <p className="body-copy">Appears once OpenSEO is connected.</p>
        ) : openseo.data?.rankings && openseo.data.rankings.length > 0 ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="pre-heading-sm">{['Keyword', 'Position now', 'Before', 'Page'].map((h) => <th key={h} className="px-2 pb-2">{h}</th>)}</tr></thead>
            <tbody>{openseo.data.rankings.map((r) => (
              <tr key={r.keyword} className="border-t border-[#e4e0da]">
                <td className="px-2 py-2">{r.keyword}</td>
                <td className="px-2 py-2 tabular-nums">{r.position ?? 'Not in results checked'}</td>
                <td className="px-2 py-2 tabular-nums">{r.previous ?? '—'}</td>
                <td className="px-2 py-2 break-all text-xs">{r.url ?? '—'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : (
          <p className="body-copy">{openseo.data?.rankingsMessage ?? 'No keywords are being tracked yet.'}</p>
        )}
      </Panel>

      <Panel title="Your pages in Google" source="Search Console · up to 500 pages" loading={pages.loading} error={pages.error} onRetry={pages.retry}>
        {pages.data && <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm">
          <thead><tr className="pre-heading-sm">{['Page', 'Visits from Google', 'Times shown', 'Click rate', 'Position'].map((h) => <th key={h} className="px-2 pb-2">{h}</th>)}</tr></thead>
          <tbody>{pages.data.rows.map((r) => <tr key={r.page} className="border-t border-[#e4e0da]">
            <td className="max-w-[460px] px-2 py-2"><a className="link break-all" href={r.page} target="_blank" rel="noreferrer">{r.page}</a></td>
            <td className="px-2 py-2 tabular-nums">{r.clicks.toLocaleString('en-GB')} <span className="text-xs text-[#706c67]">(was {r.prevClicks})</span></td>
            <td className="px-2 py-2 tabular-nums">{r.impressions.toLocaleString('en-GB')}</td>
            <td className="px-2 py-2 tabular-nums">{(r.ctr * 100).toFixed(1)}%</td>
            <td className="px-2 py-2 tabular-nums">{r.position.toFixed(1)}</td>
          </tr>)}</tbody>
        </table></div>}
      </Panel>
    </div>
  );
}
