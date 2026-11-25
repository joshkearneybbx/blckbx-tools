import type { ReactNode } from 'react';
import { PageHeader } from '@/components/marketing/ui';
import { InSection, SectionTabs, type SectionTab } from '@/components/marketing/SectionTabs';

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
      <PageHeader title="Website performance" subtitle={<p>blckbx.co.uk</p>} />
      <SectionTabs tabs={TABS} label="Website pages" />
      <div className="mt-8">
        <InSection>{children}</InSection>
      </div>
    </>
  );
}
