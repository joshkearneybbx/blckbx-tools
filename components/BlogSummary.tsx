'use client';

import { formatNumber, formatPct } from '@/lib/dateRange';

export interface BlogSummaryData {
  blogShareOfOrganicClicks: number | null;
  postsPublishedInPeriod: number;
  signupsFromBlogReaders: number | null;
  blogShareOfSignups: number | null;
}

export function BlogSummary({ summary }: { summary: BlogSummaryData }) {
  const cards = [
    {
      label: 'Blog share of organic clicks',
      value: summary.blogShareOfOrganicClicks == null ? 'n/a' : formatPct(summary.blogShareOfOrganicClicks, 1),
    },
    { label: 'Posts published in period', value: formatNumber(summary.postsPublishedInPeriod) },
    { label: 'Signups from blog readers', value: summary.signupsFromBlogReaders == null ? 'n/a' : formatNumber(summary.signupsFromBlogReaders) },
    {
      label: 'Blog share of signups',
      value: summary.blogShareOfSignups == null ? 'n/a' : formatPct(summary.blogShareOfSignups, 1),
    },
  ];
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="wash flex flex-col p-3">
          <p className="pre-heading-sm" style={{ minHeight: '2.8em' }}>{c.label}</p>
          <p
            className="mt-1 text-[20px] font-semibold tabular-nums"
            style={{ color: 'var(--graphite)', lineHeight: 1.15 }}
          >
            {c.value}
          </p>
        </div>
      ))}
    </div>
  );
}
