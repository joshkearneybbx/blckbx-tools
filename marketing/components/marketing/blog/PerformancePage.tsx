'use client';

import { useState } from 'react';
import { Info } from 'lucide-react';
import type { BlogRowData } from '@/components/BlogTable';
import { usePanel } from '@/components/usePanel';
import { formatCount, formatDateLong, formatPercent } from '@/lib/marketing/compare';
import { launchText, WEBSITE_LAUNCH_AT } from '@/lib/marketing/launch';
import { formatRange } from '@/lib/marketing/period';
import { usePeriod } from '../hooks';
import { StackedTable } from '../StackedTable';
import { Card, ErrorState, LoadingState, PeriodPicker } from '../ui';

interface BlogResponse {
  rows: BlogRowData[];
  googleWindow?: { start: string; end: string };
}

/** A blog post's own address, not the blog's front page or a category list. */
const isPost = (path: string) => /^\/blog\/(?!category\/)[^/?#]+\/?$/.test(path);
const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`);

/**
 * Days a post could earn visits in the Google window: from the later of the window's start and the
 * post's publish date. Null when it wasn't published yet or the date isn't known.
 */
export function daysLive(publishedAt: string | null, w: { start: string; end: string }): number | null {
  if (!publishedAt) return null;
  const from = publishedAt > w.start ? publishedAt : w.start;
  if (from > w.end) return 0;
  return Math.round((dayMs(w.end) - dayMs(from)) / 86_400_000) + 1;
}

type Sort = 'visits' | 'perWeek' | 'newest';
const SORTS: { key: Sort; label: string }[] = [
  { key: 'visits', label: 'Most visits from Google' },
  { key: 'perWeek', label: 'Most visits a week' },
  { key: 'newest', label: 'Newest first' },
];

const th = 'whitespace-nowrap py-2 pr-3 text-[12px] font-semibold text-sand-800';
const td = 'py-2.5 pr-3 text-right text-ink';

/** Blog writer › How posts are doing: each post's Google results and readers for the chosen dates. */
export function PerformancePage() {
  // "Since launch" means BlckBook's launch, which says nothing about blog posts: use the last 30 days.
  const { period, choice, setPeriod, ready, query } = usePeriod({ replace: { key: 'since_launch', with: '30d' } });
  const [sort, setSort] = useState<Sort>('visits');
  const posts = usePanel<BlogResponse>(ready ? '/api/posthog/blog-analytics' : '/api/health', ready ? query : 28, null);
  const w = posts.data?.googleWindow;
  const launchDay = WEBSITE_LAUNCH_AT.slice(0, 10);
  const readersShown = period.current.end >= launchDay;

  const rows = (posts.data?.rows ?? [])
    .filter((r) => isPost(r.path))
    .map((r) => {
      const days = w ? daysLive(r.publishedAt, w) : null;
      const perWeek = days && r.organicClicks !== null ? (r.organicClicks / days) * 7 : null;
      return { ...r, days, perWeek };
    })
    .sort((a, b) =>
      sort === 'newest'
        ? (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')
        : sort === 'perWeek'
          ? (b.perWeek ?? -1) - (a.perWeek ?? -1)
          : (b.organicClicks ?? -1) - (a.organicClicks ?? -1) || (b.readers ?? -1) - (a.readers ?? -1)
    );

  return (
    <div className="space-y-6">
      {/* The card below says exactly which days the figures cover, so no period line here. */}
      <div className="flex justify-end">
        <PeriodPicker key={period.key + (period.range?.from ?? '')} choice={choice} onChange={setPeriod} hide={['since_launch']} />
      </div>

      <Card title="How existing posts are doing">
        <p className="-mt-2 mb-4 text-[14px] leading-[21px] text-grey-800">
          {w ? `Google figures cover ${formatRange(w)}, as Google runs about two days behind. ` : ''}
          {readersShown
            ? `Readers are people who opened the post on the new website, which went live at ${launchText(WEBSITE_LAUNCH_AT)}.`
            : 'Readers are only counted on the new website, which went live after these dates.'}
        </p>
        <label className="mb-4 flex w-fit flex-col gap-1 text-[13px] font-semibold text-grey-800">
          Sort by
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="h-11 rounded-lg border border-sand-300 bg-white px-3 text-[14px] font-normal text-ink hover:border-sand-700"
          >
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        {posts.error ? (
          <ErrorState what="blog post figures" detail={posts.error} onRetry={posts.retry} />
        ) : !ready || posts.loading || !posts.data ? (
          <LoadingState label="blog post figures" rows={5} />
        ) : !rows.length ? (
          <p className="text-[14px] text-grey-800">No blog posts had visits in these dates.</p>
        ) : (
          <StackedTable>
            <table className="w-full min-w-[820px] text-[14px] leading-5">
              <thead>
                <tr className="border-b border-sand-300 text-left">
                  <th scope="col" className={th}>Post</th>
                  <th scope="col" className={th}>Published</th>
                  <th scope="col" className={`${th} text-right`}>Visits from Google</th>
                  <th scope="col" className={`${th} text-right`}>Visits a week</th>
                  <th scope="col" className={`${th} text-right`}>Times shown on Google</th>
                  <th scope="col" className={`${th} text-right`}>Average position</th>
                  {readersShown && <th scope="col" className={`${th} text-right`}>Readers</th>}
                </tr>
              </thead>
              <tbody className="figures">
                {rows.map((r) => (
                  <tr key={r.path} className="border-b border-sand-200 align-top">
                    <th scope="row" className="max-w-[360px] py-2.5 pr-3 text-left font-normal text-ink">
                      {r.title}
                      <span className="block break-all text-[13px] text-sand-800">{r.path}</span>
                    </th>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-grey-800">
                      {r.publishedAt ? formatDateLong(r.publishedAt) : <span className="text-sand-800">Not known</span>}
                    </td>
                    <td className={td}>
                      {r.organicClicks === null ? '–' : formatCount(r.organicClicks)}
                      {r.ctr !== null && r.impressions ? <span className="block text-[12px] text-sand-800">{formatPercent(r.ctr)} clicked</span> : null}
                    </td>
                    <td className={td}>
                      {r.perWeek === null ? '–' : r.perWeek < 10 ? r.perWeek.toFixed(1).replace(/\.0$/, '') : formatCount(Math.round(r.perWeek))}
                      {r.days !== null && w && r.publishedAt && r.publishedAt > w.start && (
                        <span className="block text-[12px] text-sand-800">over {r.days} {r.days === 1 ? 'day' : 'days'}</span>
                      )}
                    </td>
                    <td className={td}>{r.impressions === null ? '–' : formatCount(r.impressions)}</td>
                    <td className={td}>{r.position === null ? '–' : r.position.toFixed(1)}</td>
                    {readersShown && <td className={td}>{r.readers === null ? '–' : formatCount(r.readers)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </StackedTable>
        )}
        <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
          <Info aria-hidden size={15} className="mt-px shrink-0" />
          <span>
            Older posts have had longer to build up visits. &ldquo;Visits a week&rdquo; evens this out: for a post published during these dates
            it counts only the days since it went live. Position 1 is the top of Google&apos;s results; 1 to 10 is the first page. A dash
            means none in these dates.
          </span>
        </p>
      </Card>
    </div>
  );
}
