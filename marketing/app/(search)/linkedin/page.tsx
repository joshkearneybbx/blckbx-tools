import { Suspense } from 'react';
import { LinkedinPage } from '@/components/marketing/linkedin/LinkedinPage';

export const metadata = { title: 'LinkedIn · BlckBx Marketing' };

export default function Page() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <LinkedinPage />
    </Suspense>
  );
}
