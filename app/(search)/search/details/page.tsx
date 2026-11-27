import { Suspense } from 'react';
import { AllGoogleData } from '@/components/marketing/search/AllGoogleData';

export const metadata = { title: 'All Google data · Search & social · BlckBx Marketing' };

export default function SearchDetailsPage() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <AllGoogleData />
    </Suspense>
  );
}
