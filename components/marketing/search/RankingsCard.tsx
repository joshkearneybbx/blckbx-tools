'use client';

import { ArrowDown, ArrowUp, ExternalLink } from 'lucide-react';
import type { OpenSeoOverview } from '@/lib/openseo';
import { countOf, formatCount } from '@/lib/marketing/compare';
import { Card, DataState, ErrorState, LoadingState } from '../ui';
import type { Loaded } from '../hooks';

const SEVERITY_LABEL: Record<string, string> = { critical: 'Urgent', warning: 'Worth fixing', info: 'Minor' };

/** Keyword positions OpenSEO tracks, and its latest website health check. Free reads only. */
export function RankingsCard({ q }: { q: Loaded<OpenSeoOverview> }) {
  const openLink = q.data?.project?.url && (
    <a
      href={q.data.project.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline decoration-sand-400 underline-offset-4"
    >
      Open OpenSEO
      <ExternalLink aria-hidden size={14} />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );

  return (
    <Card title="Google rankings" action={openLink || undefined}>
      {q.error ? (
        <ErrorState what="OpenSEO" detail={q.error} onRetry={q.retry} />
      ) : q.loading || !q.data ? (
        <LoadingState label="OpenSEO" rows={3} />
      ) : !q.data.connected ? (
        <DataState kind="not_connected" title="OpenSEO isn't connected yet">
          Once it is, this shows where the keywords we track rank on Google and the latest website health check.
        </DataState>
      ) : (
        <Connected d={q.data} />
      )}
    </Card>
  );
}

function Connected({ d }: { d: OpenSeoOverview }) {
  const rankings = d.rankings ?? [];
  const audit = d.audit;
  const issueCount = (sev: string) => audit?.summary.filter((s) => s.severity === sev).reduce((n, s) => n + s.count, 0) ?? 0;

  if (!rankings.length && !audit) {
    return (
      <DataState kind="empty" title="Nothing tracked in OpenSEO yet">
        <p>OpenSEO is connected. This fills in once it is set up for blckbx.co.uk:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Add the keywords you want to track under Rank Tracking.</li>
          <li>Run a Site Audit for the website health check.</li>
        </ul>
      </DataState>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-[14px] font-semibold text-ink">Tracked keywords</h3>
        {!rankings.length ? (
          <p className="text-[14px] text-sand-800">{d.rankingsMessage ?? 'No keywords are tracked yet. Add them under Rank Tracking in OpenSEO.'}</p>
        ) : (
          <table className="w-full text-[14px] leading-5">
            <thead>
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className="py-2 pr-3 font-semibold">Keyword</th>
                <th scope="col" className="py-2 text-right font-semibold">Position</th>
              </tr>
            </thead>
            <tbody className="figures">
              {rankings.slice(0, 10).map((r) => {
                const moved = r.position !== null && r.previous !== null ? r.previous - r.position : null;
                return (
                  <tr key={r.keyword} className="border-b border-sand-200 align-top">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink [overflow-wrap:anywhere]">{r.keyword}</th>
                    <td className="py-2.5 text-right text-ink">
                      {r.position === null ? <span className="text-sand-800">Not in the top 100</span> : r.position}
                      {moved !== null && moved !== 0 && (
                        <span className={`ml-2 inline-flex items-center text-[13px] font-semibold ${moved > 0 ? 'text-positive' : 'text-negative'}`}>
                          {moved > 0 ? <ArrowUp aria-hidden size={13} /> : <ArrowDown aria-hidden size={13} />}
                          <span aria-hidden>{Math.abs(moved)}</span>
                          <span className="sr-only">{`${moved > 0 ? 'Up' : 'Down'} ${countOf(Math.abs(moved), 'place', 'places')}`}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-[14px] font-semibold text-ink">Website health check</h3>
        {!audit ? (
          <p className="text-[14px] text-sand-800">No health check has run yet. Start a Site Audit in OpenSEO.</p>
        ) : (
          <>
            <p className="text-[14px] leading-[21px] text-grey-800">
              From the latest OpenSEO audit: <strong className="text-ink">{formatCount(issueCount('critical'))} urgent</strong> and{' '}
              {countOf(issueCount('warning'), 'issue', 'issues')} worth fixing.
            </p>
            {audit.topIssues.length > 0 && (
              <ul className="mt-3 divide-y divide-sand-200 border-y border-sand-200 text-[14px] leading-5">
                {audit.topIssues.slice(0, 5).map((i, n) => (
                  <li key={`${i.title}-${n}`} className="py-2.5">
                    <span className="mr-2 rounded bg-sand-100 px-1.5 py-0.5 text-[11px] font-semibold text-sand-800">{SEVERITY_LABEL[i.severity] ?? i.severity}</span>
                    <span className="text-ink">{i.title}</span>
                    {i.url && <div className="mt-0.5 text-[13px] text-sand-800 [overflow-wrap:anywhere]">{i.url.replace(/^https?:\/\/(www\.)?/, '')}</div>}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
