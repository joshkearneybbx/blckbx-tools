import { Suspense } from 'react';
import { VisitorsTab } from '@/components/marketing/website/VisitorsTab';

export const metadata = { title: 'Visitors · Website · BlckBx Marketing' };

export default function VisitorsPage() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <VisitorsTab />
    </Suspense>
  );
}
