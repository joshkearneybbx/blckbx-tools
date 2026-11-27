'use client';

import { usePathname } from 'next/navigation';
import { launchText, launchWindow, WEBSITE_LAUNCH_AT } from '@/lib/marketing/launch';
import { usePeriod } from '../hooks';
import { DownloadReportButton, PageHeader, PeriodPicker, PeriodSubtitle } from '../ui';

/**
 * The dates line for website figures. The new site went live part-way through some periods,
 * so this says what the figures really cover rather than the picker's full range.
 */
function WebsitePeriodLine() {
  const { period } = usePeriod();
  const w = launchWindow(period.current, period.previous, WEBSITE_LAUNCH_AT);
  const live = launchText(WEBSITE_LAUNCH_AT);
  if (w.state === 'before') return <p>{period.rangeText}: the old website, before the new one went live at {live}</p>;
  if (w.state === 'trimmed' || !w.compare) {
    return (
      <p>
        New website, live since {live}
        {period.partial ? ' (so far)' : ` to ${period.rangeText.split(/[–-]\s?/).pop()}`} <span aria-hidden>·</span> Compared below with the old
        website&apos;s last 28 days
      </p>
    );
  }
  return <PeriodSubtitle p={period} />;
}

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
          <WebsitePeriodLine />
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
