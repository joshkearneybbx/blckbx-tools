import { Suspense } from 'react';
import { WebsiteSummary } from '@/components/marketing/website/WebsiteSummary';

export const metadata = { title: 'Website performance · BlckBx Marketing' };

/** The Summary tab. The other website pages are the tabs above it. */
export default function WebsitePage() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <WebsiteSummary />
    </Suspense>
  );
}
