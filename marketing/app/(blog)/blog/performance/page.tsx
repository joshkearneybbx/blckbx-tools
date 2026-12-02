import { Suspense } from 'react';
import { PerformancePage } from '@/components/marketing/blog/PerformancePage';

export const metadata = { title: 'How posts are doing · BlckBx Marketing' };

export default function Page() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <PerformancePage />
    </Suspense>
  );
}
