'use client';

import { BlogTable, type BlogRowData } from '@/components/BlogTable';
import { useHealth, websiteTracked } from '@/components/ui';
import { usePanel } from '@/components/usePanel';
import { Card, ErrorState, LoadingState } from '../ui';

interface BlogResponse {
  rows: BlogRowData[];
  unmatched: { path: string; sources: string[] }[];
}

/** The existing blog table: Search Console for every post, reader figures once the website's PostHog is connected. */
export function PerformancePage() {
  const health = useHealth();
  const tracked = websiteTracked(health);
  const posts = usePanel<BlogResponse>('/api/posthog/blog-analytics', 90, null);
  // Without the website's PostHog, reader columns are unknown, not zero.
  const rows = (posts.data?.rows ?? []).map((r) =>
    tracked ? r : { ...r, pageviews: null, readers: null, avgTimeOnPageSeconds: null, signupsFromReaders: null, readerToSignupRate: null }
  );

  return (
    <Card title="How existing posts are doing">
      <p className="-mt-2 mb-4 text-[14px] leading-[21px] text-grey-800">
        The last 90 days. Google visits and positions come from Search Console.{' '}
        {tracked ? 'Readers and sign-ups come from the website analytics.' : 'Reader and sign-up columns fill in once the website analytics are connected.'}
      </p>
      {posts.error ? (
        <ErrorState what="blog post figures" detail={posts.error} onRetry={posts.retry} />
      ) : posts.loading || !posts.data ? (
        <LoadingState label="blog post figures" rows={5} />
      ) : (
        <div className="overflow-x-auto" tabIndex={0} aria-label="Blog posts table, scrolls sideways on small screens">
          <BlogTable rows={rows} unmatched={posts.data.unmatched.filter((u) => !u.sources.includes('posthog'))} />
        </div>
      )}
    </Card>
  );
}
