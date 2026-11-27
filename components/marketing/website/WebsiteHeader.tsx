'use client';

import { usePathname } from 'next/navigation';
import { usePeriod } from '../hooks';
import { DownloadReportButton, PageHeader, PeriodPicker, PeriodSubtitle } from '../ui';

/** Website section header. The period picker belongs to the Summary tab; the older tabs keep their own ranges. */
export function WebsiteHeader() {
  const pathname = usePathname();
  const { period, choice, setPeriod } = usePeriod();
  if (pathname !== '/website') {
    return <PageHeader title="Website performance" subtitle={<p>blckbx.co.uk and the employer joining pages</p>} />;
  }
  return (
    <PageHeader
      title="Website performance"
      subtitle={
        <>
          <p>blckbx.co.uk and the employer joining pages</p>
          <PeriodSubtitle p={period} />
        </>
      }
      controls={
        <>
          <PeriodPicker key={period.key + (period.range?.from ?? '')} choice={choice} onChange={setPeriod} />
          <DownloadReportButton />
        </>
      }
    />
  );
}
