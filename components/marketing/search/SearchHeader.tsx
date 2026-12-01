'use client';

import { usePeriod } from '../hooks';
import { DownloadReportButton, PageHeader, PeriodPicker, PeriodSubtitle } from '../ui';

/** Section header for Search & social, with the shared date picker on every tab. */
export function SearchHeader() {
  const { period, choice, setPeriod } = usePeriod();
  return (
    <PageHeader
      title="Search & social"
      subtitle={<PeriodSubtitle p={period} blckbookLaunch={false} />}
      controls={
        <>
          <PeriodPicker key={period.key + (period.range?.from ?? '')} choice={choice} onChange={setPeriod} />
          <DownloadReportButton />
        </>
      }
    />
  );
}
