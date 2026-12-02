import { Suspense } from 'react';
import { BlckbookPage } from '@/components/marketing/blckbook/BlckbookPage';

export const metadata = { title: 'BlckBook performance · BlckBx Marketing' };

/** The period lives in the URL, so the page renders in the browser below this boundary. */
export default function Page() {
  return (
    <Suspense
      fallback={
        <div role="status" className="pt-2">
          <span className="sr-only">Loading BlckBook…</span>
          <div aria-hidden className="h-[120px] w-2/3 animate-pulse rounded-lg bg-sand-100" />
        </div>
      }
    >
      <BlckbookPage />
    </Suspense>
  );
}
