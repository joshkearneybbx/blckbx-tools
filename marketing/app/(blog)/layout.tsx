import type { ReactNode } from 'react';
import { PageHeader } from '@/components/marketing/ui';
import { InSection, SectionTabs, type SectionTab } from '@/components/marketing/SectionTabs';

/** Blog writer: writing and research, with no reporting period (drafts aren't period figures). */
const TABS: SectionTab[] = [
  { href: '/blog', label: 'Write a draft', exact: true },
  { href: '/blog/ideas', label: 'Find ideas' },
  { href: '/blog/drafts', label: 'Drafts' },
  { href: '/blog/performance', label: 'How posts are doing' },
  { href: '/blog/rules', label: 'Writing rules' },
  { href: '/skills', label: 'All AI helpers' },
];

export default function BlogSectionLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageHeader title="Blog writer" subtitle={<p>Write and research blog posts with AI. Drafts stay here for the team to review; nothing is published automatically.</p>} />
      <SectionTabs tabs={TABS} label="Blog writer pages" />
      <div className="mt-8">
        <InSection>{children}</InSection>
      </div>
    </>
  );
}
