'use client';

import Link from 'next/link';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { usePanel } from '@/components/usePanel';
import { describeCountChange, describePositionChange, formatCount, formatPercent } from '@/lib/marketing/compare';
import type { MarketingPeriod } from '@/lib/marketing/period';
import type { SearchReport } from '@/lib/marketing/search';
import type { OpenSeoOverview } from '@/lib/openseo';
import type { ScorecardRow } from '@/lib/scorecard';
import { DailyChart } from '../DailyChart';
import { useMarketing, usePeriod } from '../hooks';
import { Card, DataState, ErrorState, Skeleton, StatCard } from '../ui';

type Search = SearchReport & { period: MarketingPeriod };

/** OpenSEO's check names, in plain English. Unknown ones keep OpenSEO's own wording. */
const CHECKS: Record<string, string> = {
  'Missing meta description': 'Pages with no description for Google to show under the title',
  'Duplicate title': 'Pages sharing the same title as another page',
  'Images missing alt text': 'Images with no description for people using screen readers',
  'Thin content': 'Pages with very little text',
  'Heading levels skip': 'Headings that skip a level (for example, a main heading followed by a small one)',
  'Title too long': 'Titles too long for Google to show in full',
  'Meta description too long': 'Descriptions too long for Google to show in full',
  'Missing title': 'Pages with no title',
  'Broken link': 'Links to pages that no longer exist',
  'Missing H1': 'Pages with no main heading',
};
const SEVERITY: Record<string, { label: string; order: number }> = {
  critical: { label: 'Urgent', order: 0 },
  warning: { label: 'Worth fixing', order: 1 },
  info: { label: 'Minor', order: 2 },
};

const more = 'mt-4 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline underline-offset-4';

function GoogleCards() {
  const { ready, query } = usePeriod();
  const q = useMarketing<Search>(ready ? `search?${query}` : null);
  if (q.error && !q.data) return <ErrorState what="the Google figures" detail={q.error} onRetry={q.retry} />;
  if (!q.data) return <Skeleton className="h-[170px]" />;
  if (!q.data.connected) {
    return (
      <DataState kind="not_connected" title="Google isn't connected yet">
        {q.data.reason}
      </DataState>
    );
  }
  const d = q.data;
  const opts = { compareLabel: d.period.compareLabel };
  const comparable = Boolean(d.windows.previous);
  return (
    <>
      <section aria-label="Google at a glance" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          lead
          label="Visits from Google"
          value={formatCount(d.clicks.value)}
          unit="clicks from Google results"
          change={comparable ? describeCountChange(d.clicks.value, d.clicks.previous, opts) : undefined}
        />
        <StatCard
          label="Times shown on Google"
          value={formatCount(d.impressions.value)}
          unit="for any search"
          support={`${formatPercent(d.clickRate.value)} of them led to a visit`}
          change={comparable ? describeCountChange(d.impressions.value, d.impressions.previous, opts) : undefined}
        />
        <StatCard
          label="Average position"
          value={d.position.value === null ? '–' : d.position.value.toFixed(1)}
          unit="1 is the top result"
          support="Lower is better"
          change={comparable ? describePositionChange(d.position.value, d.position.previous, opts) : undefined}
        />
      </section>
      <Card title="Visits from Google, day by day">
        <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
          Main website only. {d.windows.lagNote ?? 'Google figures run about two days behind.'}
        </p>
        <DailyChart points={d.daily} metric="clicks" label="Visits from Google" unit="visits" />
        <Link href={`/search?${query}`} className={more}>
          More on the Google search tab <ArrowRight aria-hidden size={15} />
        </Link>
      </Card>
    </>
  );
}

function WebsiteCheck() {
  const q = usePanel<OpenSeoOverview>('/api/openseo', 0, null);
  const audit = q.data?.audit;
  const rows = [...(audit?.summary ?? [])].sort(
    (a, b) => (SEVERITY[a.severity]?.order ?? 3) - (SEVERITY[b.severity]?.order ?? 3) || b.count - a.count
  );
  const urgent = rows.filter((r) => r.severity === 'critical').reduce((n, r) => n + r.count, 0);
  return (
    <Card title="Website check">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        Problems found by the latest OpenSEO check of the website that can affect how Google shows it. The number is how many pages or
        images have each problem.
      </p>
      {q.error ? (
        <ErrorState what="the website check" detail={q.error} onRetry={q.retry} />
      ) : q.loading ? (
        <Skeleton className="h-[200px]" />
      ) : !q.data?.connected ? (
        <DataState kind="not_connected" title="OpenSEO isn't connected yet">
          Ask the tech team to connect it.
        </DataState>
      ) : !audit ? (
        <DataState kind="no_data" title="No website check yet">
          Run a website check in OpenSEO and the results appear here.
        </DataState>
      ) : (
        <>
          <p className="mb-3 text-[15px] font-semibold text-ink">
            {urgent ? `${formatCount(urgent)} urgent ${urgent === 1 ? 'problem' : 'problems'}` : 'No urgent problems'}
          </p>
          {rows.length > 0 && (
            <table className="w-full text-[14px] leading-5">
              <thead>
                <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                  <th scope="col" className="py-2 pr-3 font-semibold">Problem</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">How serious</th>
                  <th scope="col" className="py-2 text-right font-semibold">Found</th>
                </tr>
              </thead>
              <tbody className="figures">
                {rows.map((r) => (
                  <tr key={r.title} className="border-b border-sand-200 align-top">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink">{CHECKS[r.title] ?? r.title}</th>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-grey-800">{SEVERITY[r.severity]?.label ?? 'Minor'}</td>
                    <td className="py-2.5 text-right text-ink">{formatCount(r.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {q.data.project?.url && (
            <a href={q.data.project.url} target="_blank" rel="noreferrer" className={more}>
              See which pages in OpenSEO <ExternalLink aria-hidden size={15} />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
        </>
      )}
    </Card>
  );
}

function NeedsAttention() {
  const { ready, query } = usePeriod();
  const q = usePanel<{ rows: ScorecardRow[] }>(ready ? '/api/scorecard' : '/api/health', ready ? query : 28, null);
  const rows = (q.data?.rows ?? []).filter((r) => r.rating === 'attention').slice(0, 5);
  return (
    <Card title="Pages that need attention">
      {q.error ? (
        <ErrorState what="the page ratings" detail={q.error} onRetry={q.retry} />
      ) : !ready || q.loading ? (
        <Skeleton className="h-[160px]" />
      ) : !rows.length ? (
        <p className="text-[14px] text-grey-800">Nothing flagged right now.</p>
      ) : (
        <ul className="space-y-3 text-[14px] leading-5">
          {rows.map((r) => (
            <li key={r.path}>
              <span className="break-all font-medium text-ink">{r.path}</span>
              <span className="block text-[13px] text-grey-800">{r.reasons.join('. ')}</span>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/working?${query}`} className={more}>
        See every page <ArrowRight aria-hidden size={15} />
      </Link>
    </Card>
  );
}

function TopIdeas() {
  const q = usePanel<{ opportunities: { id: string; title: string; hypothesis: string }[] }>('/api/opportunities?limit=3&status=open', 0, null);
  const items = q.data?.opportunities ?? [];
  return (
    <Card title="Things to try next">
      {q.error ? (
        <ErrorState what="the ideas" detail={q.error} onRetry={q.retry} />
      ) : q.loading ? (
        <Skeleton className="h-[160px]" />
      ) : !items.length ? (
        <p className="text-[14px] text-grey-800">No open ideas yet.</p>
      ) : (
        <ol className="list-decimal space-y-3 pl-5 text-[14px] leading-5">
          {items.map((o) => (
            <li key={o.id}>
              <span className="font-medium text-ink">{o.title}</span>
              <span className="block text-[13px] text-grey-800">{o.hypothesis}</span>
            </li>
          ))}
        </ol>
      )}
      <Link href="/backlog" className={more}>
        See all ideas <ArrowRight aria-hidden size={15} />
      </Link>
    </Card>
  );
}

/** Website › Google and page health: how Google sees the main website, and what to fix. */
export function HealthTab() {
  return (
    <div className="space-y-6">
      <GoogleCards />
      <WebsiteCheck />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <NeedsAttention />
        <TopIdeas />
      </div>
    </div>
  );
}
