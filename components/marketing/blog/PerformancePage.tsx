'use client';

import { useState } from 'react';
import type { BlogRowData } from '@/components/BlogTable';
import { usePanel } from '@/components/usePanel';
import { formatCount, formatPercent } from '@/lib/marketing/compare';
import { launchText, WEBSITE_LAUNCH_AT } from '@/lib/marketing/launch';
import { Card, ErrorState, LoadingState } from '../ui';

interface BlogResponse {
  rows: BlogRowData[];
}

/** A blog post's own address, not the blog's front page or a category list. */
const isPost = (path: string) => /^\/blog\/(?!category\/)[^/?#]+\/?$/.test(path);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

const th = 'whitespace-nowrap py-2 pr-3 text-[12px] font-semibold text-sand-800';
const td = 'py-2.5 pr-3 text-right text-ink';

/** Blog writer › How posts are doing: Google for the last 90 days, readers on the new website. */
export function PerformancePage() {
  // Fixed when the page opens: the last 90 days to today.
  const [range] = useState(() => `period=custom&from=${iso(Date.now() - 89 * 86_400_000)}&to=${iso(Date.now())}`);
  const posts = usePanel<BlogResponse>('/api/posthog/blog-analytics', range, null);
  const rows = (posts.data?.rows ?? [])
    .filter((r) => isPost(r.path))
    .sort((a, b) => (b.organicClicks ?? -1) - (a.organicClicks ?? -1) || (b.readers ?? -1) - (a.readers ?? -1));

  return (
    <Card title="How existing posts are doing">
      <p className="-mt-2 mb-4 text-[14px] leading-[21px] text-grey-800">
        Google figures cover the last 90 days and run about two days behind. Readers are people who opened the post on the new website,
        since it went live at {launchText(WEBSITE_LAUNCH_AT)}.
      </p>
      {posts.error ? (
        <ErrorState what="blog post figures" detail={posts.error} onRetry={posts.retry} />
      ) : posts.loading || !posts.data ? (
        <LoadingState label="blog post figures" rows={5} />
      ) : !rows.length ? (
        <p className="text-[14px] text-grey-800">No blog posts had visits in these 90 days.</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} aria-label="Blog posts table, scrolls sideways on small screens">
          <table className="w-full min-w-[720px] text-[14px] leading-5">
            <thead>
              <tr className="border-b border-sand-300 text-left">
                <th scope="col" className={th}>Post</th>
                <th scope="col" className={`${th} text-right`}>Visits from Google</th>
                <th scope="col" className={`${th} text-right`}>Times shown on Google</th>
                <th scope="col" className={`${th} text-right`}>Average position</th>
                <th scope="col" className={`${th} text-right`}>Readers</th>
              </tr>
            </thead>
            <tbody className="figures">
              {rows.map((r) => (
                <tr key={r.path} className="border-b border-sand-200 align-top">
                  <th scope="row" className="max-w-[380px] py-2.5 pr-3 text-left font-normal text-ink">
                    {r.title}
                    <span className="block break-all text-[13px] text-sand-800">{r.path}</span>
                  </th>
                  <td className={td}>
                    {r.organicClicks === null ? '–' : formatCount(r.organicClicks)}
                    {r.ctr !== null && r.impressions ? <span className="block text-[12px] text-sand-800">{formatPercent(r.ctr)} clicked</span> : null}
                  </td>
                  <td className={td}>{r.impressions === null ? '–' : formatCount(r.impressions)}</td>
                  <td className={td}>{r.position === null ? '–' : r.position.toFixed(1)}</td>
                  <td className={td}>{r.readers === null ? <span className="text-sand-800">Not known</span> : formatCount(r.readers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[13px] leading-[18px] text-sand-800">
        Position 1 is the top of Google&apos;s results; 1 to 10 is the first page. A dash means Google didn&apos;t show the post.
      </p>
    </Card>
  );
}
