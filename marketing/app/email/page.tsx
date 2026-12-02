import { Suspense } from 'react';
import { EmailPage } from '@/components/marketing/email/EmailPage';

export const metadata = { title: 'Email performance · BlckBx Marketing' };

export default function Page() {
  return (
    <Suspense fallback={<div role="status" className="h-[180px] animate-pulse rounded-lg bg-sand-100"><span className="sr-only">Loading…</span></div>}>
      <EmailPage />
    </Suspense>
  );
}
