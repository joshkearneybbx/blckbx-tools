'use client';

import { Info } from 'lucide-react';
import {
  countOf,
  describeCountChange,
  describeRateChange,
  formatCount,
  formatDateLong,
  formatPercent,
} from '@/lib/marketing/compare';
import type { MarketingPeriod } from '@/lib/marketing/period';
import type { BlckbookResult, EmailResult } from '@/lib/marketing/sources';
import { launchText } from '@/lib/marketing/launch';
import type { WebsiteFigures, WebsiteReport } from '@/lib/marketing/website';
import type { Loaded } from '../hooks';
import { Card, DataState, DetailsLink, ErrorState, LoadingState, MetricTile } from '../ui';

type WithPeriod<T> = T & { period: MarketingPeriod };

// ------------------------------------------------------------------ email

export function LatestEmailCard({ q }: { q: Loaded<EmailResult> }) {
  const report = q.data?.connected ? q.data.report : null;
  const before = q.data?.connected ? q.data.previousReport : null;
  const vsPrevious = { compareLabel: 'the previous email' };

  return (
    <Card
      title={
        report ? (
          <>
            <span className="font-semibold">Latest email:</span> {report.subject || report.name}
          </>
        ) : (
          'Latest email'
        )
      }
      action={<DetailsLink href="/email">Email details</DetailsLink>}
    >
      {q.error ? (
        <ErrorState what="the latest email" detail={q.error} onRetry={q.retry} />
      ) : q.loading || !q.data ? (
        <LoadingState label="the latest email" rows={4} tiles />
      ) : !q.data.connected ? (
        <DataState kind="not_connected" title="Brevo isn't connected yet">
          Ask the tech team to connect Brevo. Results for each email will appear here.
        </DataState>
      ) : !report ? (
        <DataState kind="empty" title="No emails sent yet">
          Brevo has no sent campaigns.
        </DataState>
      ) : (
        <>
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
            The most recent email sent from Brevo{report.sentAt ? `, on ${formatDateLong(report.sentAt)}` : ''}. Delivered to{' '}
            {formatCount(report.delivered)} people. Figures cover all its results so far, whatever period is selected.
          </p>
          <div className="grid grid-cols-1 gap-3 @min-[300px]:grid-cols-2 @min-[760px]:grid-cols-4">
            <MetricTile
              value={formatPercent(report.clickRate)}
              label="clicked something"
              note={countOf(report.uniqueClickers, 'person', 'people')}
              change={before ? describeRateChange(report.clickRate, before.clickRate, vsPrevious) : undefined}
            />
            <MetricTile
              value={formatPercent(report.openRate)}
              label="opened it"
              note={countOf(report.uniqueOpens, 'person', 'people')}
              change={before ? describeRateChange(report.openRate, before.openRate, vsPrevious) : undefined}
            />
            {report.links[0] ? (
              <MetricTile
                eyebrow={report.links[0].label}
                value={formatCount(report.links[0].clicks)}
                label="clicks on the top button"
                note={`of ${countOf(report.totalClicks, 'click', 'clicks')} in total`}
              />
            ) : (
              <MetricTile value="–" label="no clicks yet" />
            )}
            <MetricTile
              value={formatCount(report.unsubscribes)}
              label="unsubscribed"
              note={`${formatPercent(report.unsubscribeRate)} of people`}
              change={
                before
                  ? describeRateChange(report.unsubscribeRate, before.unsubscribeRate, { ...vsPrevious, favourable: 'lower' })
                  : undefined
              }
            />
          </div>
          {!before && <p className="mt-3 text-[13px] text-sand-800">There is no earlier email to compare with.</p>}
        </>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------ website

export function WebsiteCard({ q }: { q: Loaded<WithPeriod<WebsiteReport>> }) {
  return (
    <Card title="Website" aside="(blckbx.co.uk)" action={<DetailsLink href="/website">Website details</DetailsLink>}>
      {q.error ? (
        <ErrorState what="website visitors" detail={q.error} onRetry={q.retry} />
      ) : q.loading || !q.data ? (
        <LoadingState label="website figures" rows={3} tiles />
      ) : !q.data.connected ? (
        <DataState kind="not_connected" title="The website isn't connected yet">
          {q.data.reason} Visitors, clicks through to pay and the most-read blog post will appear here.
        </DataState>
      ) : q.data.beforeLaunch ? (
        <DataState kind="no_data" title="Before the new website">
          {q.data.message} The Website page compares the old site with the new one.
        </DataState>
      ) : (
        <WebsiteTiles d={q.data} />
      )}
    </Card>
  );
}

function WebsiteTiles({ d }: { d: WithPeriod<WebsiteFigures> }) {
  const opts = { compareLabel: d.period.compareLabel };
  // No previous figure means the earlier period was the old website, so no comparison line.
  const ch = (c: { value: number | null; previous: number | null }) =>
    d.period.comparable && c.previous !== null ? describeCountChange(c.value, c.previous, opts) : undefined;
  const top = d.topBlogPosts[0];
  return (
    <>
    <div className="grid grid-cols-1 gap-3 @min-[300px]:grid-cols-2 @min-[760px]:grid-cols-3">
      <MetricTile
        value={formatCount(d.visitors.value)}
        label="visitors"
        change={ch(d.visitors)}
      />
      <MetricTile
        value={formatCount(d.clickedToPay.value)}
        label="clicked through to pay"
        change={ch(d.clickedToPay)}
      />
      {top ? (
        <div className="flex min-w-0 flex-col rounded-lg bg-sand-100 p-4 @min-[300px]:col-span-2 @min-[760px]:col-span-1">
          <p className="text-[13px] font-semibold leading-[18px] text-ink">Top blog post</p>
          <p className="mt-1.5 font-serif text-[22px] leading-[26px] text-ink [overflow-wrap:anywhere]">{top.title || top.path}</p>
          <p className="figures mt-auto pt-3 text-[14px] leading-5 text-grey-800">{countOf(top.readers, 'reader', 'readers')}</p>
        </div>
      ) : (
        <div className="@min-[300px]:col-span-2 @min-[760px]:col-span-1">
        <DataState kind="empty" title="No blog posts read">
          No one read a blog post in this period.
        </DataState>
        </div>
      )}
    </div>
    {d.launch.trimmed && (
      <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
        <Info aria-hidden size={15} className="mt-px shrink-0" />
        New website only: figures start when it went live, at {launchText(d.launch.at)}.
      </p>
    )}
    </>
  );
}

// ------------------------------------------------------------------ BlckBook

export function BlckbookCard({ q }: { q: Loaded<WithPeriod<BlckbookResult>> }) {
  return (
    <Card title="BlckBook" aside="(blckbook.app)" action={<DetailsLink href="/blckbook">BlckBook details</DetailsLink>}>
      {q.error ? (
        <ErrorState what="BlckBook" detail={q.error} onRetry={q.retry} />
      ) : q.loading || !q.data ? (
        <LoadingState label="BlckBook figures" rows={3} tiles />
      ) : !q.data.connected ? (
        <DataState kind="not_connected" title="BlckBook isn't connected yet">
          Ask the tech team to connect BlckBook&apos;s analytics.
        </DataState>
      ) : q.data.coverage.current === 'none' ? (
        <DataState kind="no_data" title={`No BlckBook figures for ${q.data.period.label}`}>
          {q.data.notes[0]} Choose &ldquo;This month so far&rdquo; or &ldquo;Last 30 days&rdquo; to see them.
        </DataState>
      ) : (
        <BlckbookTiles d={q.data} />
      )}
    </Card>
  );
}

function BlckbookTiles({ d }: { d: WithPeriod<Extract<BlckbookResult, { connected: true }>> }) {
  const opts = { compareLabel: d.period.compareLabel };
  const ch = (c: { value: number | null; previous: number | null }) =>
    d.period.comparable ? describeCountChange(c.value, c.previous, opts) : undefined;
  const coverageNote = d.coverage.current === 'partial' || (d.period.comparable && d.coverage.previous !== 'full') ? d.notes[0] : null;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 @min-[480px]:grid-cols-3">
        <MetricTile
          value={formatCount(d.visitors.value)}
          label="visitors"
          change={ch(d.visitors)}
        />
        <MetricTile
          value={formatCount(d.peopleWhoWentToShop.value)}
          label={d.peopleWhoWentToShop.value === 1 ? 'person went to a shop' : 'people went to a shop'}
          note={`${countOf(d.shopClicks.value, 'click', 'clicks')} to shops`}
          change={ch(d.peopleWhoWentToShop)}
        />
        <MetricTile
          value={formatCount(d.saves.value)}
          label="gifts saved"
          change={ch(d.saves)}
        />
      </div>
      <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
        <Info aria-hidden size={15} className="mt-px shrink-0" />
        <span>
          We can see clicks to shops, not purchases.
          {coverageNote && ` ${coverageNote}`}
        </span>
      </p>
    </>
  );
}
