'use client';

import type { MarketingPeriod } from '@/lib/marketing/period';
import type { BlckbookResult, EmailResult, SignupLine } from '@/lib/marketing/sources';
import type { WebsiteReport } from '@/lib/marketing/website';
import { useMarketing, usePeriod } from '../hooks';
import { DownloadReportButton, PageHeader, PeriodPicker, PeriodSubtitle } from '../ui';
import { BlckbookCard, LatestEmailCard, SocialsCard, WebsiteCard } from './ChannelCards';
import type { SearchReport } from '@/lib/marketing/search';
import type { LinkedinReport } from '@/lib/linkedin/report';
import { SignupsCard } from './SignupsCard';
import { TrendCard } from './TrendCard';

type P<T> = T & { period: MarketingPeriod };

export function Overview() {
  const { period: p, choice, setPeriod, ready, query } = usePeriod();
  // Each panel loads on its own; nothing starts until the saved period is known.
  const at = (path: string) => (ready ? `${path}?${query}` : null);

  const status = useMarketing<{ website: boolean; email: boolean; blckbook: boolean }>('status');
  const signups = useMarketing<{ period: MarketingPeriod; lines: SignupLine[] }>(at('signups'));
  const email = useMarketing<EmailResult>('email');
  const website = useMarketing<P<WebsiteReport>>(at('website'));
  const blckbook = useMarketing<P<BlckbookResult>>(at('blckbook'));
  const search = useMarketing<P<SearchReport>>(at('search'));
  const linkedin = useMarketing<P<LinkedinReport | { connected: false; reason: string }>>(at('linkedin'));

  return (
    <>
      <PageHeader
        title="Marketing overview"
        subtitle={<PeriodSubtitle p={p} />}
        controls={
          <>
            <PeriodPicker key={p.key + (p.range?.from ?? '')} choice={choice} onChange={setPeriod} />
            <DownloadReportButton />
          </>
        }
      />

      <div className="mt-8">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SignupsCard q={signups} />
          <TrendCard connected={status.error ? { website: true, email: true, blckbook: true } : status.data} />
          <LatestEmailCard q={email} />
          <WebsiteCard q={website} />
          <div className="xl:col-span-2">
            <BlckbookCard q={blckbook} />
          </div>
          <div className="xl:col-span-2">
            <SocialsCard search={search} linkedin={linkedin} />
          </div>
        </div>
      </div>
    </>
  );
}
