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
import type { SearchReport } from '@/lib/marketing/search';
import type { LinkedinReport } from '@/lib/linkedin/report';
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
          {q.data.message} Choose “Since launch” to see the new website.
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

// ------------------------------------------------------------------ socials

type SearchData = WithPeriod<SearchReport>;
type LinkedinData = WithPeriod<LinkedinReport | { connected: false; reason: string }>;

/** Google searches for our name and LinkedIn at a glance. Each half loads and fails on its own. */
export function SocialsCard({ search, linkedin }: { search: Loaded<SearchData>; linkedin: Loaded<LinkedinData> }) {
  return (
    <Card title="Search and social" action={<DetailsLink href="/search">Search &amp; social details</DetailsLink>}>
      <div className="grid grid-cols-1 gap-3 @min-[480px]:grid-cols-2 @min-[900px]:grid-cols-4">
        <SearchTile q={search} />
        <LinkedinTiles q={linkedin} />
      </div>
      <SocialsNotes search={search.data} linkedin={linkedin.data} />
    </Card>
  );
}

function SearchTile({ q }: { q: Loaded<SearchData> }) {
  if (q.error) return <ErrorState what="Google searches" detail={q.error} onRetry={q.retry} />;
  if (q.loading || !q.data) return <div aria-hidden className="h-[150px] animate-pulse rounded-lg bg-sand-100" />;
  if (!q.data.connected) {
    return (
      <DataState kind="not_connected" title="Google isn't connected yet">
        {q.data.reason}
      </DataState>
    );
  }
  const d = q.data;
  const b = d.branded;
  return (
    <MetricTile
      eyebrow="Google"
      value={formatCount(b.impressions.value)}
      label="searches for BlckBx"
      note={countOf(b.clicks.value, 'visit from them', 'visits from them')}
      change={d.windows.previous ? describeCountChange(b.impressions.value, b.impressions.previous, { compareLabel: d.period.compareLabel }) : undefined}
    />
  );
}

function LinkedinTiles({ q }: { q: Loaded<LinkedinData> }) {
  const span = '@min-[480px]:col-span-1 @min-[900px]:col-span-3';
  if (q.error) return <div className={span}><ErrorState what="LinkedIn" detail={q.error} onRetry={q.retry} /></div>;
  if (q.loading || !q.data) return <div aria-hidden className={`h-[150px] animate-pulse rounded-lg bg-sand-100 ${span}`} />;
  const d = q.data;
  if (!d.connected) {
    return (
      <div className={span}>
        <DataState kind="not_connected" title="LinkedIn isn't set up yet">{d.reason}</DataState>
      </div>
    );
  }
  const c = d.content.metrics;
  const f = d.followers.metrics;
  if (!d.hasData || (!c && !f)) {
    return (
      <div className={span}>
        <DataState kind="no_data" title="No LinkedIn figures for these dates">
          Upload LinkedIn&apos;s reports on the LinkedIn tab to fill this in.
        </DataState>
      </div>
    );
  }
  const opts = { compareLabel: d.period.compareLabel };
  const ch = (x: { value: number | null; previous: number | null } | undefined) =>
    x && x.previous !== null ? describeCountChange(x.value, x.previous, opts) : undefined;
  const top = d.posts[0];
  return (
    <>
      <MetricTile eyebrow="LinkedIn" value={c ? formatCount(c.impressions.value) : '–'} label="times posts were seen" change={ch(c?.impressions)} />
      <MetricTile
        eyebrow="LinkedIn"
        value={f ? formatCount(f.newFollowers.value) : '–'}
        label="new followers"
        note={d.followerTotal ? `${formatCount(d.followerTotal.value)} in total on ${formatDateLong(d.followerTotal.day)}` : undefined}
        change={ch(f?.newFollowers)}
      />
      {top ? (
        <a
          href={top.link}
          target="_blank"
          rel="noreferrer"
          className="group flex min-w-0 flex-col rounded-lg bg-sand-100 p-4 hover:bg-sand-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span className="mb-1.5 text-[13px] font-semibold leading-[18px] text-ink">Most popular LinkedIn post</span>
          <span className="line-clamp-3 font-serif text-[20px] leading-6 text-ink group-hover:underline">{top.headline || 'Untitled post'}</span>
          <span className="figures mt-auto pt-3 text-[14px] leading-5 text-grey-800">
            {top.impressions === null ? '' : `${formatCount(top.impressions)} views · `}
            {countOf(top.engagements, 'interaction', 'interactions')}
          </span>
          <span className="sr-only">(opens LinkedIn in a new tab)</span>
        </a>
      ) : (
        <DataState kind="empty" title="No posts">No LinkedIn posts in these dates.</DataState>
      )}
    </>
  );
}

function SocialsNotes({ search, linkedin }: { search?: SearchData; linkedin?: LinkedinData }) {
  const notes: string[] = [];
  if (search?.connected) notes.push(search.windows.lagNote ?? 'Google figures run about two days behind.');
  if (linkedin?.connected) {
    const t = linkedin.content.coverageText ?? linkedin.followers.coverageText;
    if (t) notes.push(`LinkedIn figures cover ${t}, the days that have been uploaded.`);
  }
  if (!notes.length) return null;
  return (
    <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
      <Info aria-hidden size={15} className="mt-px shrink-0" />
      {notes.join(' ')}
    </p>
  );
}
