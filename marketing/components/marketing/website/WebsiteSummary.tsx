'use client';

import { useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { countOf, describeCountChange, formatCount, formatDuration } from '@/lib/marketing/compare';
import type { MarketingPeriod } from '@/lib/marketing/period';
import type { WebsiteDailyKey, WebsiteEras, WebsiteFigures, WebsiteReport } from '@/lib/marketing/website';
import type { OLD_SITE_BASELINE } from '@/lib/marketing/baseline';
import { launchText, WEBSITE_LAUNCH_AT } from '@/lib/marketing/launch';
import { DailyChart } from '../DailyChart';
import { StackedTable } from '../StackedTable';
import { EmployersCard } from './EmployersCard';
import { PartnershipsCard } from './PartnershipsCard';
import { useMarketing, useOldSiteComparison, usePeriod } from '../hooks';
import { AboutNumbers, Card, DataState, ErrorState, MetricSelect, RankedBarList, Skeleton, StatCard } from '../ui';

type Data = WebsiteFigures & { period: MarketingPeriod };

const DAILY: { key: WebsiteDailyKey; label: string; unit: string }[] = [
  { key: 'visitors', label: 'Visitors', unit: 'visitors' },
  { key: 'members', label: 'New paying members', unit: 'new members' },
  { key: 'enquiries', label: 'Enquiries', unit: 'enquiries' },
];

function Headline({ d }: { d: Data }) {
  // No previous figure means the earlier period was the old website: no comparison line.
  const ch = (c: { value: number | null; previous: number | null }) =>
    d.period.comparable && c.previous !== null ? describeCountChange(c.value, c.previous, { compareLabel: d.period.compareLabel }) : undefined;
  return (
    <section aria-label="Website at a glance" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard lead label="New paying members" value={formatCount(d.newMembers.value)} unit="people reached a payment-successful page" change={ch(d.newMembers)} />
      <StatCard lead label="Enquiries" value={formatCount(d.enquiries.value)} unit="people sent an enquiry or asked for a call" change={ch(d.enquiries)} />
      <StatCard lead label="Visitors" value={formatCount(d.visitors.value)} unit="different people" change={ch(d.visitors)} />
      <StatCard label="Visited a joining page" value={formatCount(d.visitedJoinPage.value)} unit="people saw the join page or an employer page" change={ch(d.visitedJoinPage)} />
      <StatCard label="Clicked through to pay" value={formatCount(d.clickedToPay.value)} unit="people pressed the button that goes to payment" change={ch(d.clickedToPay)} />
      <StatCard
        label="Average time per visit"
        value={formatDuration(d.avgVisitSeconds.value)}
        unit="for visits that viewed at least one page"
        change={ch(d.avgVisitSeconds)}
      />
    </section>
  );
}

/** The joining steps as plain totals. They are not the same people, so no conversion rate is shown. */
function ActivityCard({ d }: { d: Data }) {
  const steps = [
    { label: 'Visited the website', value: d.visitors.value ?? 0 },
    { label: 'Visited a joining page', value: d.visitedJoinPage.value ?? 0 },
    { label: 'Clicked through to pay', value: d.clickedToPay.value ?? 0 },
    { label: 'Became paying members', value: d.newMembers.value ?? 0 },
  ];
  return (
    <Card title="Joining activity">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">How many people reached each step in this period.</p>
      <RankedBarList rows={steps.map((s) => ({ label: s.label, value: s.value, key: s.label }))} unit={['person', 'people']} empty="" />
      <p className="mt-4 flex gap-2 text-[13px] leading-[18px] text-sand-800">
        <Info aria-hidden size={15} className="mt-px shrink-0" />
        Each step is a total for the period, not necessarily the same people. Someone can pay in a later period than they visited.
      </p>
    </Card>
  );
}

function SourcesCard({ d }: { d: Data }) {
  return (
    <Card title="Where people found us">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">Based on how each person arrived on their first visit in this period.</p>
      {!d.sources.length ? (
        <DataState kind="empty" title="No visits">
          No one visited the website in this period.
        </DataState>
      ) : (
        <StackedTable>
        <table className="w-full text-[14px] leading-5">
          <thead>
            <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
              <th scope="col" className="py-2 pr-3 font-semibold">Source</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Visitors</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">New members</th>
              <th scope="col" className="py-2 text-right font-semibold">Enquiries</th>
            </tr>
          </thead>
          <tbody className="figures">
            {d.sources.map((s) => (
              <tr key={s.source} className="border-b border-sand-200">
                <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink">{s.source}</th>
                <td className="py-2.5 pr-3 text-right text-ink">{formatCount(s.visitors)}</td>
                <td className="py-2.5 pr-3 text-right text-ink">{formatCount(s.newMembers)}</td>
                <td className="py-2.5 text-right text-ink">{formatCount(s.enquiries)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </StackedTable>
      )}
      <p className="mt-3 text-[13px] leading-[18px] text-sand-800">
        Direct means no referrer: typed in, bookmarked, or opened from an app that hides where links come from.
      </p>
    </Card>
  );
}

type ErasResponse =
  | { connected: true; eras: WebsiteEras; baseline: typeof OLD_SITE_BASELINE }
  | { connected: false; reason: string; baseline: typeof OLD_SITE_BASELINE };

function Row({ label, old, now, note }: { label: string; old: ReactNode; now: ReactNode; note?: string }) {
  return (
    <tr className="border-b border-sand-200 align-top">
      <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink">
        {label}
        {note && <div className="text-[13px] text-sand-800">{note}</div>}
      </th>
      <td className="py-2.5 pr-3 text-right text-ink">{old}</td>
      <td className="py-2.5 text-right text-ink">{now}</td>
    </tr>
  );
}

/** A 28-day total with a daily or weekly average, so a short new-site span can be read against it. */
function Total({ n }: { n: number }) {
  const perDay = n / 28;
  return (
    <>
      {formatCount(n)}
      <span className="block text-[13px] text-sand-800">
        {n === 0 ? 'none' : perDay >= 1 ? `about ${Math.round(perDay)} a day` : `about ${Math.max(1, Math.round(perDay * 7))} a week`}
      </span>
    </>
  );
}

/** The old site's last 28 days next to the new site so far, side by side, with no up/down verdicts. */
function OldVsNewCard() {
  const q = useMarketing<ErasResponse>('website/eras');
  const b = q.data?.baseline;
  const e = q.data?.connected ? q.data.eras : null;
  const days = e ? e.current.days : 0;
  const daysText = days < 1 ? 'less than a day' : countOf(Math.floor(days), 'day', 'days');
  return (
    <Card title="New website compared with the old one">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        The new site since it went live at {launchText(WEBSITE_LAUNCH_AT)}, next to the old site&apos;s last 28 days. Same definitions on
        both sides.
      </p>
      {q.error ? (
        <ErrorState what="the old and new website figures" detail={q.error} onRetry={q.retry} />
      ) : q.loading && !q.data ? (
        <Skeleton className="h-[240px]" />
      ) : (
        <>
          {e ? (
            <>
              <table className="w-full text-[14px] leading-5">
                <thead>
                  <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                    <th scope="col" className="py-2 pr-3 font-semibold">Measure</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">
                      Old website
                      <span className="block font-normal">last 28 days</span>
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      New website
                      <span className="block font-normal">{daysText} so far</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="figures">
                  <Row label="Visitors a day" note="Average of each day's different people" old={formatCount(e.old.visitorsPerDay)} now={formatCount(e.current.visitorsPerDay)} />
                  <Row label="Average time per visit" old={formatDuration(e.old.avgVisitSeconds)} now={formatDuration(e.current.avgVisitSeconds)} />
                  <Row label="Clicked through to pay" note="Total, with the old site's average" old={<Total n={e.old.payClicks} />} now={formatCount(e.current.payClicks)} />
                  <Row label="New paying members" old={<Total n={e.old.members} />} now={formatCount(e.current.members)} />
                  <Row label="Enquiries" old={<Total n={e.old.enquiries} />} now={formatCount(e.current.enquiries)} />
                </tbody>
              </table>
              {days < 7 && (
                <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
                  <Info aria-hidden size={15} className="mt-px shrink-0" />
                  Early days: under a week of the new site, and launch day was only half a day. Daily averages settle after a week or two.
                </p>
              )}
            </>
          ) : (
            q.data && !q.data.connected && <DataState kind="not_connected" title="Website analytics unavailable">{q.data.reason}</DataState>
          )}

          {b && (
            <div className="mt-6 grid grid-cols-1 gap-6 @min-[760px]:grid-cols-2">
              <div>
                <h3 className="text-[14px] font-semibold text-ink">Google before launch</h3>
                <p className="text-[13px] text-sand-800">{b.google.period}</p>
                <dl className="figures mt-2 space-y-1.5 text-[14px]">
                  {[
                    ['Visits from Google', formatCount(b.google.clicks)],
                    ['Times shown on Google', formatCount(b.google.impressions)],
                    ['Share that led to a visit', `${Math.round(b.google.clickRate * 1000) / 10}%`],
                    ['Average position', b.google.position.toFixed(1)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 border-b border-sand-200 pb-1.5">
                      <dt className="text-grey-800">{k}</dt>
                      <dd className="font-semibold text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] leading-[18px] text-grey-800 marker:text-sand-600">
                  {b.facts.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                  <li>{b.compareAfter}</li>
                </ul>
              </div>
              <div>
                <h3 className="text-[14px] font-semibold text-ink">Page speed score (out of 100)</h3>
                <p className="text-[13px] text-sand-800">Lighthouse, same server and conditions</p>
                <table className="figures mt-2 w-full text-[14px] leading-5">
                  <thead>
                    <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                      <th scope="col" className="py-1.5 pr-3 font-semibold">Page</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-semibold">Old</th>
                      <th scope="col" className="py-1.5 text-right font-semibold">New</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.speed.map((r) => (
                      <tr key={r.page} className="border-b border-sand-200">
                        <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">
                          {r.page}
                          <div className="text-[13px] text-sand-800">
                            Main content shown in {r.oldPaint} before, {r.newPaint} now
                          </div>
                        </th>
                        <td className="py-2 pr-3 text-right text-ink">{r.old}</td>
                        <td className="py-2 text-right font-semibold text-ink">{r.new}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[12px] text-sand-800 @min-[760px]:col-span-2">{b.source}.</p>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function Loading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading website figures…</span>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[170px]" />
        ))}
      </div>
      <Skeleton className="h-[360px]" />
    </div>
  );
}

export function WebsiteSummary() {
  const { ready, query, setPeriod } = usePeriod();
  const q = useMarketing<WebsiteReport & { period: MarketingPeriod }>(ready ? `website?${query}` : null);
  const [metric, setMetric] = useState<WebsiteDailyKey>('visitors');
  // Now, fixed when the page opens.
  const [now] = useState(() => Date.now());
  // The old website is left out until comparisons are switched on.
  const compareOn = useOldSiteComparison();

  if (q.error && !q.data) return <ErrorState what="website figures" detail={q.error} onRetry={q.retry} />;
  if (!q.data) return <Loading />;
  if (!q.data.connected) {
    return (
      <DataState kind="not_connected" title="The website isn't connected yet">
        {q.data.reason}
      </DataState>
    );
  }
  if (q.data.beforeLaunch) {
    return (
      <div className="space-y-6">
        <DataState kind="no_data" title="These dates are the old website">
          <p>{q.data.message}</p>
          <button
            type="button"
            onClick={() => setPeriod('since_launch')}
            className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-[14px] font-medium text-sand-50"
          >
            Show the new website
          </button>
        </DataState>
        {compareOn && <OldVsNewCard />}
        <EmployersCard />
        <PartnershipsCard />
      </div>
    );
  }
  const d = q.data as Data;
  const opt = DAILY.find((o) => o.key === metric)!;
  const launchNote: string | null = null; // The header says when the figures start.
  // When the comparison first appears (weeks 4 to 8), it leads the page; after that it sits lower down.
  const leadWithComparison = compareOn && now - Date.parse(WEBSITE_LAUNCH_AT) < 56 * 86_400_000;

  return (
    <div className="space-y-6">
      {launchNote && (
        <p className="flex gap-2 text-[14px] leading-[21px] text-grey-800">
          <Info aria-hidden size={16} className="mt-0.5 shrink-0 text-sand-800" />
          {launchNote}
        </p>
      )}
      {leadWithComparison && <OldVsNewCard />}
      <Headline d={d} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card
          title="Day by day"
          action={<MetricSelect label="Measure to show" value={metric} options={DAILY} onChange={setMetric} />}
          className="xl:col-span-2"
        >
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
            {opt.label} each day{d.launch.trimmed ? ', since the new website went live' : `, ${d.period.rangeText}`}.
          </p>
          <DailyChart points={d.daily} metric={metric} label={opt.label} unit={opt.unit} />
        </Card>
        <ActivityCard d={d} />
      </div>

      <SourcesCard d={d} />
      <EmployersCard />
      <PartnershipsCard />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Most-read blog posts">
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">By the number of different readers.</p>
          <RankedBarList
            rows={d.topBlogPosts.map((b) => ({ label: b.title ?? b.path, value: b.readers, key: b.path }))}
            unit={['reader', 'readers']}
            empty="No blog posts were read in this period."
          />
        </Card>
        <Card title="Most-opened FAQs">
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">By the number of different people who opened each question.</p>
          <RankedBarList
            rows={d.topFaqs.map((f) => ({ label: f.question, value: f.opens, key: f.question }))}
            unit={['person', 'people']}
            empty="No FAQs were opened in this period."
          />
        </Card>
      </div>

      {compareOn && !leadWithComparison && <OldVsNewCard />}

      <AboutNumbers
        points={[
          ...d.notes.filter((n) => !n.startsWith('Figures start when the new website')),
          'Visitors are different people who viewed at least one page, with known bots and test sites removed. People who block analytics are not counted.',
          'Clicked through to pay counts presses of the last button before payment: “Continue to checkout” on the new site, “Start my application” or “Pay now” before.',
          'Average time per visit is from PostHog’s sessions, for visits that started on the website.',
          'The old website is everything before the launch moment. Its figures are kept separate and never used for the up and down comparisons.',
        ]}
      />
    </div>
  );
}
