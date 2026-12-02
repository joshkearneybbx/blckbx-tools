'use client';

import { StackedTable } from '../StackedTable';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePanel } from '@/components/usePanel';
import { formatCount } from '@/lib/marketing/compare';
import { WEBSITE_LAUNCH_AT } from '@/lib/marketing/launch';
import { normalizePath } from '@/lib/paths';
import type { Rating, ScorecardRow } from '@/lib/scorecard';
import { usePeriod } from '../hooks';
import { Card, ErrorState, Skeleton } from '../ui';

interface ScorecardResponse {
  rows: ScorecardRow[];
  sources: { openseo: boolean; posthog: boolean };
  compare: boolean;
  note: string;
}
interface ChangeRow { pagePath?: string; page_path?: string; shippedAt?: string; shipped_at?: string; summary: string }

const RATING: Record<Rating, { label: string; className: string }> = {
  attention: { label: 'Needs attention', className: 'bg-[#f8e7e5] text-[#9a302b]' },
  watch: { label: 'Keep an eye on', className: 'bg-[#f6efe2] text-[#7a5a1e]' },
  working: { label: 'Working', className: 'bg-[#e6f2ec] text-[#1f6b4b]' },
};

function Badge({ rating }: { rating: Rating }) {
  const r = RATING[rating];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ${r.className}`}>{r.label}</span>;
}

function problems(issues: ScorecardRow['issues']): string {
  if (!issues) return 'Not checked';
  const parts = [
    issues.critical ? `${issues.critical} urgent` : '',
    issues.warning ? `${issues.warning} minor` : '',
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'None';
}

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Website › What's working: every page Google shows, rated, with the reasons and the last change. */
export function WorkingTab() {
  const { ready, query } = usePeriod();
  const [filter, setFilter] = useState<Rating | 'all'>('all');
  // For eight weeks after launch Google still lists some old-website addresses.
  const [recentLaunch] = useState(() => Date.now() - Date.parse(WEBSITE_LAUNCH_AT) < 56 * 86_400_000);
  const card = usePanel<ScorecardResponse>(ready ? '/api/scorecard' : '/api/health', ready ? query : 28, null);
  const changes = usePanel<{ changes: ChangeRow[] }>('/api/seo-changes?limit=500', 0, null);

  const lastChange = useMemo(() => {
    const m = new Map<string, { date: string; summary: string }>();
    for (const c of changes.data?.changes ?? []) {
      const path = c.pagePath ?? c.page_path;
      if (!path || path === '*') continue;
      const key = normalizePath(path);
      if (!m.has(key)) m.set(key, { date: String(c.shippedAt ?? c.shipped_at).slice(0, 10), summary: c.summary });
    }
    return m;
  }, [changes.data]);

  const all = ready && !card.loading ? card.data?.rows ?? [] : [];
  const rows = all.filter((r) => filter === 'all' || r.rating === filter);
  const count = (r: Rating) => all.filter((x) => x.rating === r).length;
  const pill = (on: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border px-4 text-[14px] ${on ? 'border-ink bg-ink text-sand-50' : 'border-sand-300 bg-white text-ink hover:border-sand-700'}`;

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-[15px] leading-[23px] text-grey-800">
        Every website page that appears on Google, rated, with the reasons and the last change we made to it.
      </p>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show pages">
        <button type="button" className={pill(filter === 'all')} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          All pages ({all.length})
        </button>
        {(['attention', 'watch', 'working'] as Rating[]).map((r) => (
          <button key={r} type="button" className={pill(filter === r)} aria-pressed={filter === r} onClick={() => setFilter(r)}>
            {RATING[r].label} ({count(r)})
          </button>
        ))}
      </div>

      <Card title="Pages">
        {card.data?.note && (
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
            {card.data.note}
            {recentLaunch && ' Some addresses are from the old website: Google takes a few weeks to swap them for the new ones.'}
          </p>
        )}
        {card.error ? (
          <ErrorState what="the page ratings" detail={card.error} onRetry={card.retry} />
        ) : !ready || card.loading || !card.data ? (
          <div role="status">
            <span className="sr-only">Loading page ratings…</span>
            <Skeleton className="h-[300px]" />
          </div>
        ) : !rows.length ? (
          <p className="text-[14px] text-sand-800">No pages in this group.</p>
        ) : (
          <StackedTable>
            <table className="w-full min-w-[860px] text-[14px] leading-5">
              <thead>
                <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                  <th scope="col" className="py-2 pr-3 font-semibold">Page</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Rating and why</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Visits from Google</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Visitors</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Problems found</th>
                  <th scope="col" className="py-2 font-semibold">Last change</th>
                </tr>
              </thead>
              <tbody className="figures">
                {rows.map((r) => {
                  const change = lastChange.get(r.path);
                  return (
                    <tr key={r.path} className="border-b border-sand-200 align-top">
                      <th scope="row" className="max-w-[240px] break-all py-2.5 pr-3 text-left font-normal text-ink">{r.path}</th>
                      <td className="max-w-[300px] py-2.5 pr-3 text-grey-800">
                        <Badge rating={r.rating} />
                        <span className="mt-1 block text-[13px] leading-[18px]">{r.reasons.join('. ')}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right text-ink">
                        {formatCount(r.clicks)}
                        {card.data!.compare && <span className="block text-[12px] text-sand-800">was {formatCount(r.prevClicks)}</span>}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-ink">{r.visitors === null ? <span className="text-sand-800">Not known</span> : formatCount(r.visitors)}</td>
                      <td className="py-2.5 pr-3 text-grey-800">{problems(r.issues)}</td>
                      <td className="max-w-[220px] py-2.5 text-[13px] leading-[18px] text-grey-800">
                        {change ? <>{day(change.date)}: {change.summary}</> : <span className="text-sand-800">None logged</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </StackedTable>
        )}
      </Card>

      <details className="rounded-lg border border-sand-300 bg-white p-4 text-[14px] leading-[21px] text-grey-800">
        <summary className="min-h-11 cursor-pointer content-center font-medium text-ink">How pages are rated</summary>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li><strong>Needs attention:</strong> an urgent problem from the latest website check, visits from Google down by 30% or more (from at least 10), or shown on Google 200 or more times with fewer than 1 in 100 people clicking.</li>
          <li><strong>Working:</strong> at least 10 visits from Google, no fewer than before, and no urgent problems.</li>
          <li><strong>Keep an eye on:</strong> everything else, including pages with too few visits to judge.</li>
          <li>Visitors counts people on the new website only. Problems come from the latest OpenSEO website check.</li>
        </ul>
      </details>

      <p className="text-[14px] text-grey-800">
        Changed something on a page?{' '}
        <Link href="/changes" className="font-medium text-ink underline underline-offset-4">
          Add it to the change log
        </Link>{' '}
        so we can see whether it worked.
      </p>
    </div>
  );
}
