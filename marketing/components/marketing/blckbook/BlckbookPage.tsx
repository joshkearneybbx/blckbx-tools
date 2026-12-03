'use client';

import { useId, useState } from 'react';
import { ChevronDown, ExternalLink, Info } from 'lucide-react';
import type { BlckbookReport, DailyKey } from '@/lib/blckbook';
import { countOf, describeCountChange, describeRateChange, formatCount, formatPercent } from '@/lib/marketing/compare';
import type { MarketingPeriod } from '@/lib/marketing/period';
import type { BlckbookResult } from '@/lib/marketing/sources';
import { DailyChart } from '../DailyChart';
import { useMarketing, usePeriod } from '../hooks';
import {
  AboutNumbers,
  AttentionNote,
  Card,
  DataState,
  DownloadReportButton,
  ErrorState,
  LoadingState,
  PageHeader,
  PeriodPicker,
  PeriodSubtitle,
  RankedBarList,
  Skeleton,
  StatCard,
} from '../ui';

type Data = BlckbookReport & { period: MarketingPeriod };

const DAILY_OPTIONS: { key: DailyKey; label: string; unit: string }[] = [
  { key: 'visitors', label: 'Visitors', unit: 'visitors' },
  { key: 'openers', label: 'People who looked at a gift', unit: 'people' },
  { key: 'shoppers', label: 'People who went to a shop', unit: 'people' },
  { key: 'signups', label: 'New sign-ups', unit: 'sign-ups' },
];

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-11 max-w-full cursor-pointer appearance-none rounded-lg border border-sand-300 bg-white pl-3.5 pr-10 text-[14px] font-medium text-ink hover:border-sand-700"
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sand-800" />
    </div>
  );
}

// ------------------------------------------------------------------ sections

function Headline({ d }: { d: Data }) {
  const opts = { compareLabel: d.period.compareLabel };
  const ch = (c: { value: number | null; previous: number | null }) =>
    d.period.comparable ? describeCountChange(c.value, c.previous, opts) : undefined;
  return (
    <section aria-label="BlckBook at a glance" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard lead label="New sign-ups" value={formatCount(d.signups.value)} unit="people created an account" change={ch(d.signups)} />
      <StatCard
        lead
        label="Went to a shop"
        value={formatCount(d.peopleWhoWentToShop.value)}
        unit="people clicked through to a shop"
        support={`${countOf(d.shopClicks.value, 'click', 'clicks')} to shops in total`}
        change={ch(d.peopleWhoWentToShop)}
      />
      <StatCard label="Visitors" value={formatCount(d.visitors.value)} unit="different people" change={ch(d.visitors)} />
      <StatCard
        label="Looked at a gift"
        value={formatCount(d.peopleWhoOpened.value)}
        unit="people opened at least one gift"
        support={`${countOf(d.giftOpens.value, 'gift', 'gifts')} opened in total`}
        change={ch(d.peopleWhoOpened)}
      />
      <StatCard
        label="Gifts saved"
        value={formatCount(d.saves.value)}
        unit="times a gift was saved"
        support={`${countOf(d.shares.value, 'list', 'lists')} shared`}
        change={ch(d.saves)}
      />
      <StatCard
        label="Clicked through to BlckBx"
        value={formatCount(d.peopleWhoClickedToBlckbx.value)}
        unit="people pressed &ldquo;Need a hand?&rdquo; to reach BlckBx"
        support={`${countOf(d.blckbxClicks.value, 'click', 'clicks')} in total`}
        change={ch(d.peopleWhoClickedToBlckbx)}
      />
    </section>
  );
}

function DailyCard({ d }: { d: Data }) {
  const [metric, setMetric] = useState<DailyKey>('visitors');
  const opt = DAILY_OPTIONS.find((o) => o.key === metric)!;
  return (
    <Card title="Day by day" action={<Select label="Measure to show" value={metric} options={DAILY_OPTIONS} onChange={setMetric} />} className="xl:col-span-2">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        {opt.label} each day, {d.period.rangeText}.
      </p>
      <DailyChart points={d.daily} metric={metric} label={opt.label} unit={opt.unit} />
    </Card>
  );
}

function ShoppingCard({ d }: { d: Data }) {
  const t = d.shopThrough;
  return (
    <Card title="Shopping interest">
      {t.rate === null ? (
        <DataState kind="empty" title="No gifts opened">
          No one opened a gift in this period.
        </DataState>
      ) : (
        <div className="flex flex-1 flex-col">
          <p className="figures font-serif text-[44px] font-medium leading-[48px] text-ink">{formatPercent(t.rate)}</p>
          <p className="mt-1 text-[15px] leading-[22px] text-ink">
            of people who looked at a gift went on to a shop: {formatCount(t.shopped)} of {formatCount(t.opened)}.
          </p>
          {!d.period.comparable ? null : t.previousRate !== null ? (
            <p className="mt-3 text-[13px] leading-[18px]">
              {(() => {
                const c = describeRateChange(t.rate, t.previousRate, { compareLabel: d.period.compareLabel });
                return <span className={c.tone === 'good' ? 'text-positive' : c.tone === 'bad' ? 'text-negative' : 'text-sand-800'}>{c.text}</span>;
              })()}
            </p>
          ) : (
            <p className="mt-3 text-[13px] leading-[18px] text-sand-800">No earlier numbers to compare with yet</p>
          )}
          <dl className="mt-5 space-y-2 border-t border-sand-300 pt-4 text-[14px] leading-5">
            <div className="flex justify-between gap-4">
              <dt className="text-grey-800">Clicks to shops</dt>
              <dd className="figures font-semibold text-ink">{formatCount(d.shopClicks.value)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-grey-800">Gifts saved</dt>
              <dd className="figures font-semibold text-ink">{formatCount(d.saves.value)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-grey-800">Lists shared</dt>
              <dd className="figures font-semibold text-ink">{formatCount(d.shares.value)}</dd>
            </div>
          </dl>
          <p className="mt-auto flex gap-2 pt-5 text-[13px] leading-[18px] text-sand-800">
            <Info aria-hidden size={15} className="mt-px shrink-0" />
            We can see clicks to shops, not purchases.
          </p>
        </div>
      )}
    </Card>
  );
}

const NO_REFERRER_HELP =
  'People who arrived without anything telling us where from: a typed or saved address, an app, or a work email system that hides where links come from.';

function SourcesCard({ d }: { d: Data }) {
  const rows = d.sources;
  const total = rows.reduce((n, r) => n + r.people, 0);
  const hasNoReferrer = rows.some((r) => r.channel === 'No referrer');
  const hasUnnamed = rows.some((r) => r.parts.some((p) => p.detail?.endsWith('Link not named')));
  // A part is worth its own line when it says something the channel name doesn't.
  const partsOf = (r: Data['sources'][number]) => (r.parts.length > 1 || r.parts[0]?.detail ? r.parts : []);
  return (
    <Card title="Where visitors came from">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        Each person is counted once, by how they first arrived in these dates. Sign-ups and gifts are what those same people
        went on to do.
      </p>
      {!rows.length ? (
        <DataState kind="empty" title="No visitors">
          No one visited BlckBook in this period.
        </DataState>
      ) : (
        <>
          <table className="hidden w-full text-[14px] leading-5 @min-[620px]:table">
            <thead>
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Where from
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">
                  Visitors
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">
                  Signed up
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Looked at a gift
                </th>
              </tr>
            </thead>
            {rows.map((r) => (
              <tbody key={r.channel} className="figures border-b border-sand-200">
                <tr className="align-top">
                  <th scope="row" className="py-3 pr-4 text-left font-semibold text-ink">
                    {r.channel}
                    {total > 0 && <span className="ml-2 font-normal text-sand-800">{formatPercent(r.people / total)}</span>}
                  </th>
                  <td className="py-3 pr-4 text-right font-semibold text-ink">{formatCount(r.people)}</td>
                  <td className="py-3 pr-4 text-right font-semibold text-ink">{formatCount(r.signups)}</td>
                  <td className="py-3 text-right font-semibold text-ink">{formatCount(r.openers)}</td>
                </tr>
                {partsOf(r).map((p) => (
                  <tr key={p.detail ?? '-'} className="align-top text-grey-800">
                    <th scope="row" className="pb-2 pl-4 pr-4 text-left font-normal [overflow-wrap:anywhere]">
                      {p.detail ?? 'Other'}
                    </th>
                    <td className="pb-2 pr-4 text-right">{formatCount(p.people)}</td>
                    <td className="pb-2 pr-4 text-right">{formatCount(p.signups)}</td>
                    <td className="pb-2 text-right">{formatCount(p.openers)}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
          <ol className="divide-y divide-sand-200 border-y border-sand-200 @min-[620px]:hidden">
            {rows.map((r) => (
              <li key={r.channel} className="py-3">
                <p className="font-semibold text-ink">{r.channel}</p>
                <p className="figures mt-1 text-[13px] leading-[18px] text-grey-800">
                  {countOf(r.people, 'visitor', 'visitors')} · {countOf(r.signups, 'sign-up', 'sign-ups')} ·{' '}
                  {countOf(r.openers, 'person', 'people')} looked at a gift
                </p>
                {partsOf(r).length > 0 && (
                  <ul className="figures mt-2 space-y-1 border-l-2 border-sand-200 pl-3 text-[13px] leading-[18px] text-grey-800">
                    {partsOf(r).map((p) => (
                      <li key={p.detail ?? '-'}>
                        <span className="text-ink [overflow-wrap:anywhere]">{p.detail ?? 'Other'}</span>:{' '}
                        {countOf(p.people, 'visitor', 'visitors')}, {countOf(p.signups, 'sign-up', 'sign-ups')}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          <ul className="mt-4 space-y-2 text-[13px] leading-[18px] text-sand-800">
            {hasNoReferrer && (
              <li className="flex gap-2">
                <Info aria-hidden size={15} className="mt-px shrink-0" />
                <span>
                  <strong className="font-semibold">No referrer:</strong> {NO_REFERRER_HELP}
                </span>
              </li>
            )}
            {d.sourcesBeforeTagging && (
              <li className="flex gap-2">
                <Info aria-hidden size={15} className="mt-px shrink-0" />
                <span>
                  Links to BlckBook have been tagged since 23 November 2026. Before then, most visitors show as &ldquo;No
                  referrer&rdquo;, including people who came from emails.
                </span>
              </li>
            )}
            {hasUnnamed && (
            <li className="flex gap-2">
              <Info aria-hidden size={15} className="mt-px shrink-0" />
              <span>
                &ldquo;Link not named&rdquo; means the link had no <code>utm_content</code> tag, so we can&apos;t tell which
                button in the email was pressed.
              </span>
            </li>
            )}
          </ul>
        </>
      )}
    </Card>
  );
}

function GiftName({ g }: { g: Data['topGifts'][number] }) {
  return (
    <>
      <span className="font-medium text-ink">{g.name ?? `Gift ${g.id.slice(-6)}`}</span>
      <a
        href={g.link}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-0.5 inline-flex min-h-6 items-center gap-1 text-[13px] text-sand-800 underline decoration-sand-400 underline-offset-2 hover:text-ink"
      >
        View on BlckBook
        <ExternalLink aria-hidden size={12} />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </>
  );
}

function GiftsCard({ d }: { d: Data }) {
  const gifts = d.topGifts.slice(0, 5);
  return (
    <Card title="Most popular gifts">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">The five gifts opened most often.</p>
      {!gifts.length ? (
        <DataState kind="empty" title="No gifts opened">
          No one opened a gift in this period.
        </DataState>
      ) : (
        <>
          {/* Wide: a table. Narrow: one row per gift, labels kept. */}
          <table className="hidden w-full text-[14px] leading-5 @min-[620px]:table">
            <thead>
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Gift
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">
                  Opened
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">
                  Clicks to a shop
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Saved
                </th>
              </tr>
            </thead>
            <tbody className="figures">
              {gifts.map((g) => (
                <tr key={g.id} className="border-b border-sand-200 align-top">
                  <th scope="row" className="flex flex-col py-3 pr-4 text-left font-normal">
                    <GiftName g={g} />
                  </th>
                  <td className="py-3 pr-4 text-right text-ink">
                    {formatCount(g.opens)}
                    <div className="text-[13px] text-sand-800">{countOf(g.openers, 'person', 'people')}</div>
                  </td>
                  <td className="py-3 pr-4 text-right text-ink">
                    {formatCount(g.shopClicks)}
                    {g.shopClickers > 0 && <div className="text-[13px] text-sand-800">{countOf(g.shopClickers, 'person', 'people')}</div>}
                  </td>
                  <td className="py-3 text-right text-ink">{formatCount(g.saves)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ol className="divide-y divide-sand-200 border-y border-sand-200 @min-[620px]:hidden">
            {gifts.map((g) => (
              <li key={g.id} className="flex flex-col py-3">
                <GiftName g={g} />
                <p className="figures mt-1 text-[13px] leading-[18px] text-grey-800">
                  Opened {countOf(g.opens, 'time', 'times')} by {countOf(g.openers, 'person', 'people')} ·{' '}
                  {countOf(g.shopClicks, 'click', 'clicks')} to a shop · {countOf(g.saves, 'save', 'saves')}
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}

function BrowseCard({ d }: { d: Data }) {
  const lists = [
    { title: 'Shelves', rows: d.browse.shelves },
    { title: 'Gift personalities', rows: d.browse.personalities },
    { title: 'Categories', rows: d.browse.categories },
  ].filter((l) => l.rows.length);
  return (
    <Card title="What people browsed">
      <p className="-mt-2 mb-5 text-[14px] leading-5 text-grey-800">By the number of different people who opened each one.</p>
      {!lists.length ? (
        <DataState kind="empty" title="Nothing browsed">
          No one opened a shelf, personality or category in this period.
        </DataState>
      ) : (
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 @min-[760px]:grid-cols-3">
          {lists.map((l) => (
            <div key={l.title}>
              <h3 className="mb-3 text-[14px] font-semibold text-ink">{l.title}</h3>
              <RankedBarList rows={l.rows.map((r) => ({ label: r.name, value: r.people, key: r.name }))} unit={['person', 'people']} empty="" />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function MembersCard({ d }: { d: Data }) {
  const members = d.topMembers;
  return (
    <Card title="Most active members">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        Signed-up members who used BlckBook most, ranked by opens, saves and shop clicks together. Staff only: not
        included in reports.
      </p>
      {!members.length ? (
        <DataState kind="empty" title="No member activity">
          No signed-up members used BlckBook in this period.
        </DataState>
      ) : (
        <>
          <table className="w-full text-[14px] leading-5">
            <thead>
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Member
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  Opened
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  Saved
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  To a shop
                </th>
              </tr>
            </thead>
            <tbody className="figures">
              {members.map((m) => (
                <tr key={m.label} className="border-b border-sand-200 align-top">
                  <th scope="row" className="py-3 pr-3 text-left font-normal">
                    <span className="font-medium text-ink">{m.label}</span>
                    <div className="text-[13px] text-sand-800">
                      active on {m.activeDays} {m.activeDays === 1 ? 'day' : 'days'}
                    </div>
                  </th>
                  <td className="py-3 pr-3 text-right text-ink">{formatCount(m.opens)}</td>
                  <td className="py-3 pr-3 text-right text-ink">{formatCount(m.saves)}</td>
                  <td className="py-3 text-right text-ink">{formatCount(m.shopClicks)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[13px] leading-[18px] text-sand-800">
            Codes stay the same over time. BlckBx team browsers may appear here until they can be filtered out.
          </p>
        </>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------ page

function Loading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading BlckBook figures…</span>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[180px]" />
        ))}
      </div>
      <Skeleton className="h-[360px]" />
    </div>
  );
}

export function BlckbookPage() {
  const { period: p, choice, setPeriod, ready, query } = usePeriod();
  const q = useMarketing<BlckbookResult & { period: MarketingPeriod }>(ready ? `blckbook?${query}` : null);
  const d = q.data?.connected ? (q.data as Data) : null;

  // Coverage sits above the figures; definitions go in "About these numbers"; real problems stand out.
  const coverageNote =
    d && (d.coverage.current === 'partial' || (d.period.comparable && d.coverage.previous !== 'full')) ? d.notes[0] : null;
  const about = d
    ? [
        ...d.notes.filter((n) => n !== coverageNote),
        'Visitors and people counts are different people. Opens, clicks and saves count every time, so one person can count several times.',
        'New sign-ups are new accounts. Members signing in again are not counted.',
      ]
    : [];

  return (
    <>
      <PageHeader
        title="BlckBook performance"
        subtitle={
          <>
            <p>blckbook.app</p>
            <PeriodSubtitle p={p} />
          </>
        }
        controls={
          <>
            <PeriodPicker key={p.key + (p.range?.from ?? '')} choice={choice} onChange={setPeriod} />
            <DownloadReportButton />
          </>
        }
      />

      <div className="mt-8 space-y-6">
        {q.error ? (
          <ErrorState what="BlckBook" detail={q.error} onRetry={q.retry} />
        ) : q.loading || !q.data ? (
          <Loading />
        ) : !q.data.connected ? (
          <DataState kind="not_connected" title="BlckBook isn't connected yet">
            Ask the tech team to connect BlckBook&apos;s analytics.
          </DataState>
        ) : d && d.coverage.current === 'none' ? (
          <DataState kind="no_data" title={`No BlckBook figures for ${d.period.label}`}>
            <p>{d.notes[0]}</p>
            <button
              type="button"
              onClick={() => setPeriod('since_launch')}
              className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-[14px] font-medium text-sand-50"
            >
              Show since launch
            </button>
          </DataState>
        ) : d ? (
          <>
            {d.attention.map((a) => (
              <AttentionNote key={a}>{a}</AttentionNote>
            ))}
            {coverageNote && (
              <p className="flex gap-2 text-[14px] leading-[21px] text-grey-800">
                <Info aria-hidden size={16} className="mt-0.5 shrink-0 text-sand-800" />
                {coverageNote}
              </p>
            )}
            <Headline d={d} />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <DailyCard d={d} />
              <ShoppingCard d={d} />
            </div>
            <SourcesCard d={d} />
            <GiftsCard d={d} />
            <BrowseCard d={d} />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <MembersCard d={d} />
              <div className="self-start">
                <AboutNumbers points={about} />
              </div>
            </div>
          </>
        ) : (
          <LoadingState label="BlckBook figures" />
        )}
      </div>
    </>
  );
}
