'use client';

import { usePathname } from 'next/navigation';
import { usePeriod } from '../hooks';
import { DownloadReportButton, PageHeader, PeriodPicker, PeriodSubtitle } from '../ui';

/** Section header for Search & social. The detailed Google page keeps its own 7/28/90-day choice. */
export function SearchHeader() {
  const pathname = usePathname();
  const { period, choice, setPeriod } = usePeriod();
  if (pathname.startsWith('/search/details')) {
    return <PageHeader title="Search & social" subtitle={<p>Every Google Search Console table, in detail.</p>} />;
  }
  return (
    <PageHeader
      title="Search & social"
      subtitle={<PeriodSubtitle p={period} />}
      controls={
        <>
          <PeriodPicker key={period.key + (period.range?.from ?? '')} choice={choice} onChange={setPeriod} />
          <DownloadReportButton />
        </>
      }
    />
  );
}
