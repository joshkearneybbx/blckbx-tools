import { Suspense } from 'react';
import { WorkingTab } from '@/components/marketing/website/WorkingTab';

export const metadata = { title: "What's working · Website · BlckBx Marketing" };

export default function WorkingPage() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <WorkingTab />
    </Suspense>
  );
}
