import { Suspense } from 'react';
import { GoogleSearchPage } from '@/components/marketing/search/GoogleSearchPage';

export const metadata = { title: 'Google search · BlckBx Marketing' };

export default function Page() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <GoogleSearchPage />
    </Suspense>
  );
}
