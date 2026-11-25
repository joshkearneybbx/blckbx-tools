'use client';

import { getMarketingPeriod, type MarketingPeriod } from '@/lib/marketing/period';
import type { BlckbookResult, EmailResult, SignupLine } from '@/lib/marketing/sources';
import type { MonthlySummary } from '@/lib/marketing/summary';
import type { WebsiteReport } from '@/lib/marketing/website';
import { useMarketing, usePeriod } from '../hooks';
import { DownloadReportButton, ExampleDataBanner, PageHeader, PeriodPicker } from '../ui';
import { BlckbookCard, LatestEmailCard, NotesCard, WebsiteCard } from './ChannelCards';
import { SignupsCard, SummaryStrip } from './SummaryAndSignups';
import { TrendCard } from './TrendCard';

type P<T> = T & { period: MarketingPeriod };

export function Overview() {
  const { period, setPeriod, ready } = usePeriod();
  const p = getMarketingPeriod(period);
  // Each panel loads on its own; nothing starts until the saved period is known.
  const at = (path: string) => (ready ? `${path}?period=${period}` : null);

  const status = useMarketing<{ demo: boolean; website: boolean; email: boolean; blckbook: boolean }>('status');
  const summary = useMarketing<P<MonthlySummary>>(at('summary'));
  const signups = useMarketing<{ period: MarketingPeriod; lines: SignupLine[] }>(at('signups'));
  const email = useMarketing<EmailResult>('email');
  const website = useMarketing<P<WebsiteReport>>(at('website'));
  const blckbook = useMarketing<P<BlckbookResult>>(at('blckbook'));

  return (
    <>
      {status.data?.demo && <ExampleDataBanner />}
      <PageHeader
        title="Marketing overview"
        subtitle={
          <p>
            {/* Keep each date range on one line. */}
            <span className="whitespace-nowrap">
              {p.rangeText}
              {p.partial && ' (so far)'}
            </span>{' '}
            <span aria-hidden>·</span> Compared with <span className="whitespace-nowrap">{p.compareRangeText}</span>
          </p>
        }
        controls={
          <>
            <PeriodPicker value={period} onChange={setPeriod} />
            <DownloadReportButton />
          </>
        }
      />

      <div className="mt-8 space-y-6">
        <SummaryStrip q={summary} />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SignupsCard q={signups} />
          <TrendCard connected={status.error ? { website: true, email: true, blckbook: true } : status.data} />
          <LatestEmailCard q={email} />
          <WebsiteCard q={website} />
          <BlckbookCard q={blckbook} />
          <NotesCard blckbook={blckbook.data} />
        </div>
      </div>
    </>
  );
}
