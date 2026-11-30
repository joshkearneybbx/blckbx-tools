'use client';

import { StackedTable } from '../StackedTable';
import { ExternalLink } from 'lucide-react';
import { QueryTable, type QueryRowData } from '@/components/QueryTable';
import { usePanel } from '@/components/usePanel';
import { useHealth } from '@/components/ui';
import { CHECKS, SEVERITY } from '@/lib/marketing/checks';
import { formatCount, formatPercent } from '@/lib/marketing/compare';
import type { OpenSeoOverview } from '@/lib/openseo';
import { usePeriod } from '../hooks';
import { Card, DataState, ErrorState, Skeleton } from '../ui';
import { ScopeSwitch, useScope } from './GoogleSearchPage';

type Meta = { range: { note: string; compare: boolean } };
type QueryResponse = Meta & { rows: (QueryRowData & { prevClicks: number })[] };
type CountryResponse = Meta & {
  rows: { code: string; name: string; clicks: number; impressions: number; ctr: number; prevClicks: number }[];
  totals: { clicks: number; prevClicks: number };
};
type PageResponse = Meta & { rows: { page: string; clicks: number; prevClicks: number; impressions: number; ctr: number; position: number }[] };

const th = 'whitespace-nowrap py-2 pr-3 text-[12px] font-semibold text-sand-800';
const td = 'py-2.5 pr-3 text-right text-ink';

function Loading({ label }: { label: string }) {
  return (
    <div role="status">
      <span className="sr-only">Loading {label}…</span>
      <Skeleton className="h-[220px]" />
    </div>
  );
}

/** Search & social › All Google data: every search, country and page, plus the full website check. */
export function AllGoogleData() {
  const { ready, query } = usePeriod();
  const [scope, setScope] = useScope();
  const health = useHealth();
  const q = ready ? `${query}${scope === 'all' ? '&scope=all' : ''}` : 28;
  const path = (p: string) => (ready ? p : '/api/health');
  const queries = usePanel<QueryResponse>(path('/api/gsc/queries'), q, null);
  const countries = usePanel<CountryResponse>(path('/api/gsc/countries'), q, null);
  const pages = usePanel<PageResponse>(path('/api/gsc/pages'), q, null);
  const openseo = usePanel<OpenSeoOverview>('/api/openseo', 0, null);
  const queryRows = (queries.data?.rows ?? []).map((r) => ({ ...r, clicksChange: queries.data?.range.compare ? r.clicks - r.prevClicks : null }));
  const loading = (x: { loading: boolean }) => !ready || x.loading;

  return (
    <div className="space-y-6">
      <ScopeSwitch scope={scope} onChange={setScope} />

      <Card title="What people searched for">
        <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
          The 250 searches that showed us most often. {queries.data?.range.note ?? ''} Click a column heading to sort.
        </p>
        {queries.error ? (
          <ErrorState what="the searches" detail={queries.error} onRetry={queries.retry} />
        ) : loading(queries) ? (
          <Loading label="searches" />
        ) : (
          <QueryTable rows={queryRows} brandTerms={health?.brandTerms ?? ['blckbx']} lastChanges={{}} showChange={Boolean(queries.data?.range.compare)} />
        )}
      </Card>

      <Card title="Your pages in Google">
        <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">Every page Google showed, most visits first.</p>
        {pages.error ? (
          <ErrorState what="the pages" detail={pages.error} onRetry={pages.retry} />
        ) : loading(pages) ? (
          <Loading label="pages" />
        ) : !pages.data?.rows.length ? (
          <p className="text-[14px] text-grey-800">Google didn&apos;t show any pages in these dates.</p>
        ) : (
          <StackedTable className="sm:max-h-[640px] sm:overflow-auto">
            <table className="w-full min-w-[680px] text-[14px] leading-5">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-sand-300 text-left">
                  <th scope="col" className={th}>Page</th>
                  <th scope="col" className={`${th} text-right`}>Visits</th>
                  <th scope="col" className={`${th} text-right`}>Times shown</th>
                  <th scope="col" className={`${th} text-right`}>Click rate</th>
                  <th scope="col" className={`${th} text-right`}>Position</th>
                </tr>
              </thead>
              <tbody className="figures">
                {pages.data.rows.map((r) => (
                  <tr key={r.page} className="border-b border-sand-200 align-top">
                    <th scope="row" className="max-w-[420px] py-2.5 pr-3 text-left font-normal">
                      <a className="break-all text-ink underline underline-offset-4" href={r.page} target="_blank" rel="noreferrer">
                        {r.page.replace(/^https?:\/\//, '')}
                      </a>
                    </th>
                    <td className={td}>
                      {formatCount(r.clicks)}
                      {pages.data!.range.compare && <span className="block text-[12px] text-sand-800">was {formatCount(r.prevClicks)}</span>}
                    </td>
                    <td className={td}>{formatCount(r.impressions)}</td>
                    <td className={td}>{formatPercent(r.ctr)}</td>
                    <td className={td}>{r.position.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </StackedTable>
        )}
      </Card>

      <Card title="Where searchers are">
        <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
          The searcher&apos;s country as Google reports it. Google gives no town or postcode, and nothing about individuals.
        </p>
        {countries.error ? (
          <ErrorState what="the countries" detail={countries.error} onRetry={countries.retry} />
        ) : loading(countries) ? (
          <Loading label="countries" />
        ) : (
          <div className="overflow-x-auto">
            <StackedTable>
            <table className="w-full min-w-[520px] text-[14px] leading-5">
              <thead>
                <tr className="border-b border-sand-300 text-left">
                  <th scope="col" className={th}>Country</th>
                  <th scope="col" className={`${th} text-right`}>Visits</th>
                  <th scope="col" className={`${th} text-right`}>Times shown</th>
                  <th scope="col" className={`${th} text-right`}>Click rate</th>
                  <th scope="col" className={`${th} text-right`}>Share of visits</th>
                </tr>
              </thead>
              <tbody className="figures">
                {(countries.data?.rows ?? []).slice(0, 12).map((r) => (
                  <tr key={r.code} className="border-b border-sand-200">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink">{r.name}</th>
                    <td className={td}>{formatCount(r.clicks)}</td>
                    <td className={td}>{formatCount(r.impressions)}</td>
                    <td className={td}>{formatPercent(r.ctr)}</td>
                    <td className={td}>{countries.data!.totals.clicks > 0 ? formatPercent(r.clicks / countries.data!.totals.clicks, 0) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </StackedTable>
            {(countries.data?.rows.length ?? 0) > 12 && (
              <p className="mt-3 text-[13px] text-sand-800">The top 12 of {countries.data!.rows.length} countries, by visits.</p>
            )}
          </div>
        )}
      </Card>

      <Card title="Website check: every problem">
        <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">From the latest OpenSEO check of the website, with OpenSEO&apos;s advice on fixing each one.</p>
        {openseo.error ? (
          <ErrorState what="the website check" detail={openseo.error} onRetry={openseo.retry} />
        ) : openseo.loading ? (
          <Loading label="website check" />
        ) : !openseo.data?.connected ? (
          <DataState kind="not_connected" title="OpenSEO isn't connected yet">Ask the tech team to connect it.</DataState>
        ) : !openseo.data.audit ? (
          <DataState kind="no_data" title="No website check yet">Run a website check in OpenSEO and the results appear here.</DataState>
        ) : (
          <>
            <ul className="divide-y divide-sand-200 border-y border-sand-200">
              {openseo.data.audit.topIssues.map((i, n) => (
                <li key={`${i.url}-${n}`} className="py-3 text-[14px] leading-[21px]">
                  <p className="font-medium text-ink">
                    {CHECKS[i.title] ?? i.title} <span className="font-normal text-sand-800">· {SEVERITY[i.severity]?.label ?? 'Minor'}</span>
                  </p>
                  {i.url && (
                    <a className="break-all text-[13px] text-ink underline underline-offset-4" href={i.url} target="_blank" rel="noreferrer">
                      {i.url.replace(/^https?:\/\//, '')}
                    </a>
                  )}
                  {i.howToFix && <p className="mt-1 text-[13px] text-grey-800">How to fix: {i.howToFix}</p>}
                </li>
              ))}
            </ul>
            {openseo.data.project?.url && (
              <a href={openseo.data.project.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline underline-offset-4">
                Open in OpenSEO <ExternalLink aria-hidden size={15} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
