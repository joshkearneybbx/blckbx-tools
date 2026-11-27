import { Suspense, type ReactNode } from 'react';
import { InSection, SectionTabs, type SectionTab } from '@/components/marketing/SectionTabs';
import { WebsiteHeader } from '@/components/marketing/website/WebsiteHeader';

/** The Website section: one header, with its pages as tabs. Addresses are unchanged. */
const TABS: SectionTab[] = [
  { href: '/website', label: 'Summary' },
  { href: '/visitors', label: 'Visitors' },
  { href: '/working', label: "What's working" },
  { href: '/snapshot', label: 'Google and page health' },
  { href: '/ideas', label: 'Changes and ideas', also: ['/changes', '/backlog'] },
];

export default function WebsiteSectionLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div aria-hidden className="h-[120px] w-2/3 animate-pulse rounded-lg bg-sand-100" />}>
        <WebsiteHeader />
      </Suspense>
      <SectionTabs tabs={TABS} label="Website pages" />
      <div className="mt-8">
        <InSection>{children}</InSection>
      </div>
    </>
  );
}
