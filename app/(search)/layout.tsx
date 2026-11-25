import { Suspense, type ReactNode } from 'react';
import { InSection, SectionTabs, type SectionTab } from '@/components/marketing/SectionTabs';
import { SearchHeader } from '@/components/marketing/search/SearchHeader';

/** Search & social: Google search, LinkedIn, and the existing detailed Google page, as tabs. */
const TABS: SectionTab[] = [
  { href: '/search', label: 'Google search', exact: true },
  { href: '/linkedin', label: 'LinkedIn' },
  { href: '/search/details', label: 'All Google data' },
];

export default function SearchSectionLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div aria-hidden className="h-[120px] w-2/3 animate-pulse rounded-lg bg-sand-100" />}>
        <SearchHeader />
      </Suspense>
      <SectionTabs tabs={TABS} label="Search and social pages" />
      <div className="mt-8">
        <InSection>{children}</InSection>
      </div>
    </>
  );
}
