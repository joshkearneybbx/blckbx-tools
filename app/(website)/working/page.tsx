'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Panel } from '@/components/Panel';
import { usePanel } from '@/components/usePanel';
import { PageIntro, RangePicker, RatingBadge, RATING_STYLE } from '@/components/ui';
import { normalizePath } from '@/lib/paths';
import type { Rating, ScorecardRow } from '@/lib/scorecard';

interface ScorecardResponse { rows: ScorecardRow[]; sources: { openseo: boolean; posthog: boolean }; note: string }
interface ChangeRow { pagePath?: string; page_path?: string; shippedAt?: string; shipped_at?: string; summary: string }

export default function WorkingPage() {
  const [range, setRange] = useState(28);
  const [filter, setFilter] = useState<Rating | 'all'>('all');
  const card = usePanel<ScorecardResponse>('/api/scorecard', range, null);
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

  const rows = (card.data?.rows ?? []).filter((r) => filter === 'all' || r.rating === filter);
  const counts = (r: Rating) => (card.data?.rows ?? []).filter((x) => x.rating === r).length;

  return (
    <div className="space-y-6">
      <PageIntro eyebrow="Page scorecard" title="What's working" controls={<RangePicker range={range} onRange={setRange} />}>
        Every page that appears on Google, rated in plain English, with the reasons and the last change we made to it.
      </PageIntro>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show pages">
        <button type="button" className={filter === 'all' ? 'chip chip-active' : 'chip'} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All pages</button>
        {(['attention', 'watch', 'working'] as Rating[]).map((r) => (
          <button key={r} type="button" className={filter === r ? 'chip chip-active' : 'chip'} aria-pressed={filter === r} onClick={() => setFilter(r)}>
            {RATING_STYLE[r].label} ({counts(r)})
          </button>
        ))}
      </div>

      <details className="surface rounded-[var(--growth-radius)] p-4 text-sm">
        <summary className="cursor-pointer font-medium text-[#1d1c1a]">How pages are rated</summary>
        <ul className="diamond mt-3 space-y-2">
          <li className="compact"><strong>Needs attention:</strong> an urgent OpenSEO health issue, Google visits down 30% or more (from at least 10), or shown on Google 200+ times with under 1% clicking.</li>
          <li className="compact"><strong>Working:</strong> at least 10 Google visits, the same or more than the period before, and no urgent issues.</li>
          <li className="compact"><strong>Keep an eye on:</strong> everything else, including pages with too few visits to judge.</li>
          <li className="compact">Visitors and button clicks come from PostHog and appear once it&apos;s connected. A blank means not tracked, not zero.</li>
        </ul>
      </details>

      <Panel
        title="Pages"
        source={`Search Console${card.data?.sources.openseo ? ' + OpenSEO' : ''}${card.data?.sources.posthog ? ' + PostHog' : ''}`}
        note={card.data?.note}
        loading={card.loading}
        error={card.error}
        onRetry={card.retry}
      >
        {card.data && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="pre-heading-sm">
                  {['Page', 'Rating', 'Why', 'Google visits', 'Visitors', 'Button clicks', 'Health issues', 'Last change'].map((h) => <th key={h} className="px-2 pb-2">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const change = lastChange.get(r.path);
                  return (
                    <tr key={r.path} className="border-t border-[#e4e0da] align-top">
                      <td className="max-w-[260px] px-2 py-2 break-all font-medium text-[#1d1c1a]">{r.path}</td>
                      <td className="px-2 py-2"><RatingBadge rating={r.rating} /></td>
                      <td className="max-w-[280px] px-2 py-2 text-[#404040]">{r.reasons.join(' · ')}</td>
                      <td className="px-2 py-2 tabular-nums">{r.clicks} <span className="text-xs text-[#706c67]">(was {r.prevClicks})</span></td>
                      <td className="px-2 py-2 tabular-nums">{r.visitors ?? <span className="text-[#706c67]">—</span>}</td>
                      <td className="px-2 py-2 tabular-nums">{r.ctaClicks ?? <span className="text-[#706c67]">—</span>}</td>
                      <td className="px-2 py-2 tabular-nums">{r.issues ? `${r.issues.critical} urgent · ${r.issues.warning} minor` : <span className="text-[#706c67]">—</span>}</td>
                      <td className="max-w-[220px] px-2 py-2 text-xs text-[#404040]">{change ? <>{change.date}: {change.summary}</> : <span className="text-[#706c67]">None logged</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p className="body-copy mt-3">No pages in this group.</p>}
          </div>
        )}
      </Panel>

      <p className="text-sm text-[#706c67]">
        Changed something on a page? <Link href="/changes" className="link">Log it in the change log</Link> so we can see whether it worked.
      </p>
    </div>
  );
}
