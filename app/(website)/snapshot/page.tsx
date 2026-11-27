import { Suspense } from 'react';
import { HealthTab } from '@/components/marketing/website/HealthTab';

export const metadata = { title: 'Google and page health · Website · BlckBx Marketing' };

export default function SnapshotPage() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <HealthTab />
    </Suspense>
  );
}
