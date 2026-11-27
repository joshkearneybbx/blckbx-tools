import { Suspense } from 'react';
import { WritePage } from '@/components/marketing/blog/WritePage';

export const metadata = { title: 'Write a draft · BlckBx Marketing' };

export default function Page() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <WritePage />
    </Suspense>
  );
}
