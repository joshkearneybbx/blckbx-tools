import { Suspense } from 'react';
import { Overview } from '@/components/marketing/overview/Overview';

export const metadata = { title: 'Marketing overview · BlckBx Marketing' };

/** The period lives in the URL, so the page renders in the browser below this boundary. */
export default function OverviewPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="pt-2">
          <span className="sr-only">Loading the overview…</span>
          <div aria-hidden className="h-[120px] w-2/3 animate-pulse rounded-lg bg-sand-100" />
        </div>
      }
    >
      <Overview />
    </Suspense>
  );
}
