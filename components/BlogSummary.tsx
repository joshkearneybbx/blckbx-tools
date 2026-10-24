'use client';

import { formatNumber, formatPct } from '@/lib/dateRange';

export interface BlogSummaryData {
  blogShareOfOrganicClicks: number | null;
  postsPublishedInPeriod: number;
  signupsFromBlogReaders: number;
  blogShareOfSignups: number | null;
}

export function BlogSummary({ summary }: { summary: BlogSummaryData }) {
  const cards = [
    {
      label: 'Blog share of organic clicks',
      value: summary.blogShareOfOrganicClicks == null ? 'n/a' : formatPct(summary.blogShareOfOrganicClicks, 1),
    },
    { label: 'Posts published in period', value: formatNumber(summary.postsPublishedInPeriod) },
    { label: 'Signups from blog readers', value: formatNumber(summary.signupsFromBlogReaders) },
    {
      label: 'Blog share of signups',
      value: summary.blogShareOfSignups == null ? 'n/a' : formatPct(summary.blogShareOfSignups, 1),
    },
  ];
  return (
    <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-800/60">
          <p className="text-[11px] uppercase tracking-wide text-zinc-500">{c.label}</p>
          <p className="text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{c.value}</p>
        </div>
      ))}
    </div>
  );
}
