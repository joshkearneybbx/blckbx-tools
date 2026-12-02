'use client';

import { usePathname } from 'next/navigation';
import { launchText, launchWindow, WEBSITE_LAUNCH_AT } from '@/lib/marketing/launch';
import { useOldSiteComparison, usePeriod } from '../hooks';
import { DownloadReportButton, PageHeader, PeriodPicker, PeriodSubtitle } from '../ui';

/**
 * The dates line for website figures. The new site went live part-way through some periods,
 * so this says what the figures really cover rather than the picker's full range.
 */
function WebsitePeriodLine({ summary }: { summary: boolean }) {
  const { period } = usePeriod();
  const compareOn = useOldSiteComparison();
  const w = launchWindow(period.current, period.previous, WEBSITE_LAUNCH_AT);
  const live = launchText(WEBSITE_LAUNCH_AT);
  if (w.state === 'before') return <p>{period.rangeText}: the old website, before the new one went live at {live}</p>;
  if (w.state === 'trimmed' || !w.compare) {
    return (
      <p>
        New website, live since {live}
        {period.partial ? ' (so far)' : ` to ${period.rangeText.split(/[–-]\s?/).pop()}`}
        {summary && compareOn && (
          <>
            {' '}
            <span aria-hidden>·</span> Compared below with the old website&apos;s last 28 days
          </>
        )}
      </p>
    );
  }
  return <PeriodSubtitle p={period} />;
}

/** The change log and ideas aren't tied to dates, so they have no date picker. */
const UNDATED = ['/ideas', '/changes', '/backlog'];
const GOOGLE_TABS = ['/working', '/snapshot'];

/** Website section header, with the shared date picker on every dated tab. */
export function WebsiteHeader() {
  const pathname = usePathname();
  const { period, choice, setPeriod } = usePeriod();
  if (UNDATED.includes(pathname)) {
    return <PageHeader title="Website performance" subtitle={<p>blckbx.co.uk and the employer joining pages</p>} />;
  }
  return (
    <PageHeader
      title="Website performance"
      subtitle={
        <>
          <p>blckbx.co.uk and the employer joining pages</p>
          {/* Google-based tabs cover the whole period; website-analytics tabs start at the launch. */}
          {GOOGLE_TABS.includes(pathname) ? <PeriodSubtitle p={period} /> : <WebsitePeriodLine summary={pathname === '/website'} />}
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
