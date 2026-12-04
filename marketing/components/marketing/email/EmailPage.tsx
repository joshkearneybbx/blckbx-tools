'use client';

import { StackedTable } from '../StackedTable';
import { useState } from 'react';
import { Info, Lock } from 'lucide-react';
import type { CampaignReport, Unsubscriber } from '@/lib/brevo';
import { countOf, describeCountChange, describeRateChange, formatCount, formatDateLong, formatPercent } from '@/lib/marketing/compare';
import type { EmailResult } from '@/lib/marketing/sources';
import { useMarketing } from '../hooks';
import { AboutNumbers, Card, DataState, DownloadReportButton, ErrorState, LoadingState, PageHeader, RankedBarList, StatCard } from '../ui';

const MIN_COMPARABLE_SEND = 20;
const linkClicks = (r: CampaignReport) => r.links.reduce((t, l) => t + l.clicks, 0);
const th = 'whitespace-nowrap py-2 pr-3 text-[12px] font-semibold text-sand-800';
const td = 'py-2.5 pr-3 text-right text-ink';

function Headline({ r, before }: { r: CampaignReport; before: CampaignReport | null }) {
  const vs = { compareLabel: before ? `the previous email (${formatDateLong(before.sentAt)})` : 'the previous email' };
  const rate = (a: number | null, b: number | null | undefined, favourable: 'higher' | 'lower' = 'higher') =>
    before ? describeRateChange(a, b ?? null, { ...vs, favourable }) : undefined;
  return (
    <section aria-label="This email at a glance" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        lead
        label="Opened"
        value={formatPercent(r.openRate)}
        unit={`${formatCount(r.uniqueOpens)} of ${formatCount(r.delivered)} people`}
        support={
          r.appleOpens <= 0
            ? undefined
            : r.automaticOpensCounted
              ? `${formatCount(r.appleOpens)} of these were Apple Mail opening it automatically`
              : `Not counted: ${formatCount(r.appleOpens)} automatic opens by Apple Mail`
        }
        change={rate(r.openRate, before?.openRate)}
      />
      <StatCard
        lead
        label="Clicked"
        value={formatPercent(r.clickRate)}
        unit={`${formatCount(r.uniqueClickers)} people clicked a link`}
        support={`${countOf(r.totalClicks, 'click', 'clicks')} in total`}
        change={rate(r.clickRate, before?.clickRate)}
      />
      <StatCard
        label="Delivered"
        value={formatCount(r.delivered)}
        unit="people received it"
        support={r.bounces ? `${countOf(r.bounces, 'address', 'addresses')} bounced` : 'None bounced'}
        change={before ? describeCountChange(r.delivered, before.delivered, vs) : undefined}
      />
      <StatCard
        label="Unsubscribed"
        value={formatCount(r.unsubscribes)}
        unit={`${formatPercent(r.unsubscribeRate)} of people who received it`}
        support={r.complaints ? `${countOf(r.complaints, 'spam complaint', 'spam complaints')}` : 'No spam complaints'}
        change={rate(r.unsubscribeRate, before?.unsubscribeRate, 'lower')}
      />
    </section>
  );
}

function Unsubscribers({ id, count }: { id: number; count: number }) {
  const [show, setShow] = useState(false);
  const q = useMarketing<{ connected: boolean; people?: Unsubscriber[] }>(show ? `email/unsubscribes?campaign=${id}` : null);
  return (
    <Card title="Who unsubscribed">
      <p className="-mt-2 mb-4 flex gap-2 text-[14px] leading-5 text-grey-800">
        <Lock aria-hidden size={15} className="mt-0.5 shrink-0 text-sand-800" />
        For staff only, to check nobody left by mistake. Names are never included in reports.
      </p>
      {count === 0 ? (
        <p className="text-[14px] text-grey-800">Nobody unsubscribed from this email.</p>
      ) : !show ? (
        <button
          type="button"
          onClick={() => setShow(true)}
          className="inline-flex h-11 items-center rounded-lg border border-sand-300 bg-white px-4 text-[14px] font-medium text-ink hover:border-sand-700"
        >
          Show the {countOf(count, 'person', 'people')}
        </button>
      ) : q.error ? (
        <ErrorState what="the list of people who unsubscribed" detail={q.error} onRetry={q.retry} />
      ) : !q.data ? (
        <LoadingState label="who unsubscribed (Brevo takes a few seconds to prepare this)" rows={2} />
      ) : !q.data.people?.length ? (
        <p className="text-[14px] text-grey-800">Brevo didn&apos;t return anyone. They may have been deleted from Brevo since.</p>
      ) : (
        <ul className="divide-y divide-sand-200 border-y border-sand-200 text-[14px] leading-5">
          {q.data.people.map((p) => (
            <li key={p.email} className="py-2.5">
              <span className="font-medium text-ink">{p.name ?? p.email}</span>
              {p.name && <span className="block break-all text-[13px] text-sand-800">{p.email}</span>}
              {p.onLists && p.onLists.length > 0 && <span className="block text-[13px] text-grey-800">On: {p.onLists.join(', ')}</span>}
              <span className="block text-[13px] text-grey-800">{p.lists.length ? `Left: ${p.lists.join(', ')}` : 'Which list they left is not known'}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentEmails({ d, selected, onPick }: { d: Extract<EmailResult, { connected: true }>; selected: number; onPick: (id: number) => void }) {
  return (
    <Card title="Recent emails">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        The last {d.campaigns.length} emails sent from Brevo. Choose one to see it in full. Rates aren&apos;t shown for test sends to fewer than{' '}
        {MIN_COMPARABLE_SEND} people.
      </p>
      <StackedTable>
        <table className="w-full min-w-[640px] text-[14px] leading-5">
          <thead>
            <tr className="border-b border-sand-300 text-left">
              <th scope="col" className={th}>Email</th>
              <th scope="col" className={`${th} text-right`}>Delivered</th>
              <th scope="col" className={`${th} text-right`}>Opened</th>
              <th scope="col" className={`${th} text-right`}>Clicked</th>
              <th scope="col" className={`${th} text-right`}>Unsubscribed</th>
            </tr>
          </thead>
          <tbody className="figures">
            {d.campaigns.map((c) => {
              const s = c.stats;
              const test = s && s.delivered < MIN_COMPARABLE_SEND;
              return (
                <tr key={c.id} className={`border-b border-sand-200 align-top ${c.id === selected ? 'bg-sand-100' : ''}`}>
                  <th scope="row" className="max-w-[360px] py-2.5 pl-2 pr-3 text-left font-normal">
                    <button type="button" onClick={() => onPick(c.id)} aria-current={c.id === selected} className="min-h-11 text-left text-ink underline-offset-4 hover:underline">
                      {c.subject || c.name}
                      <span className="block text-[13px] text-sand-800">
                        {formatDateLong(c.sentAt)}
                        {test ? ' · a small or test send' : ''}
                      </span>
                    </button>
                  </th>
                  <td className={td}>{s ? formatCount(s.delivered) : '–'}</td>
                  <td className={td}>{s && !test ? formatPercent(s.openRate) : '–'}</td>
                  <td className={td}>{s && !test ? formatPercent(s.clickRate) : '–'}</td>
                  <td className={td}>{s ? formatCount(s.unsubscribes) : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </StackedTable>
    </Card>
  );
}

/** Email: one Brevo campaign in full, with the recent ones to compare. */
export function EmailPage() {
  const [picked, setPicked] = useState<number | null>(null);
  const q = useMarketing<EmailResult>(picked === null ? 'email' : `email?campaign=${picked}`);
  const d = q.data?.connected ? q.data : null;
  const r = d?.report ?? null;
  const pick = (id: number) => {
    setPicked(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <PageHeader
        title="Email performance"
        subtitle={<p>Emails sent from Brevo. Each email&apos;s figures cover everything since it was sent, so they keep rising for a few days.</p>}
        controls={
          <>
            {d && d.campaigns.length > 0 && (
              <label className="flex w-full min-w-0 flex-col gap-1 text-[13px] font-semibold text-grey-800 sm:w-auto">
                Email
                <select
                  value={r?.id ?? ''}
                  onChange={(e) => setPicked(Number(e.target.value))}
                  className="h-11 w-full max-w-[320px] rounded-lg border border-sand-300 bg-white px-3 text-[14px] font-normal text-ink hover:border-sand-700"
                >
                  {d.campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatDateLong(c.sentAt)}: {c.subject || c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <DownloadReportButton />
          </>
        }
      />
      <div className="mt-8 space-y-6">
        {q.error && !q.data ? (
          <ErrorState what="the emails" detail={q.error} onRetry={q.retry} />
        ) : !q.data ? (
          <LoadingState label="the emails" rows={4} tiles />
        ) : !q.data.connected ? (
          <DataState kind="not_connected" title="Brevo isn't connected yet">
            Ask the tech team to connect Brevo. Results for each email will appear here.
          </DataState>
        ) : !r ? (
          <DataState kind="empty" title="No emails sent yet">
            Brevo has no sent campaigns.
          </DataState>
        ) : (
          <>
            <section aria-label="Which email" className="space-y-1">
              <h2 className="font-serif text-[28px] leading-tight text-ink">{r.subject || r.name}</h2>
              <p className="text-[14px] leading-[21px] text-grey-800">
                Sent {formatDateLong(r.sentAt)}
                {r.audience.length > 0 && <> to {r.audience.join(', ')}</>}. Delivered to {countOf(r.delivered, 'person', 'people')}.
                {d!.previousReport && <> Compared with the previous email, &ldquo;{d!.previousReport.subject || d!.previousReport.name}&rdquo;.</>}
              </p>
              {r.delivered > 0 && r.delivered < MIN_COMPARABLE_SEND && (
                <p className="flex gap-2 pt-1 text-[14px] text-grey-800">
                  <Info aria-hidden size={16} className="mt-0.5 shrink-0 text-sand-800" />
                  This went to very few people, so it looks like a test send. Its percentages don&apos;t mean much.
                </p>
              )}
            </section>

            <Headline r={r} before={d!.previousReport} />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <Card title="What people clicked">
                <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">Each link or button in the email, by the number of clicks.</p>
                <RankedBarList
                  rows={r.links.map((l) => ({
                    label: (
                      <>
                        {l.label}
                        <span className="block break-all text-[12px] text-sand-800">{l.url.replace(/^https?:\/\//, '').replace(/\?.*$/, '')}</span>
                      </>
                    ),
                    value: l.clicks,
                    key: l.url,
                  }))}
                  unit={['click', 'clicks']}
                  empty={r.uniqueClickers > 0 ? 'Brevo hasn’t split the clicks by link yet. Check back later.' : 'Nobody has clicked a link yet.'}
                />
                {r.links.length > 0 && linkClicks(r) < r.totalClicks && (
                  <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
                    <Info aria-hidden size={15} className="mt-px shrink-0" />
                    These add up to {formatCount(linkClicks(r))} of the {formatCount(r.totalClicks)} clicks. Brevo&apos;s per-link figures trail the
                    totals, especially in the first day or two, and never quite match them.
                  </p>
                )}
              </Card>
              <Unsubscribers key={r.id} id={r.id} count={r.unsubscribes} />
            </div>

            <RecentEmails d={d!} selected={r.id} onPick={pick} />

            <AboutNumbers
              points={[
                'Opened is the share of people who received the email and opened it. Brevo leaves out Apple Mail opening emails automatically for privacy, and security scanners and other bots, so these are people actually opening it. Some email apps block the tracking, so the real figure can be a little higher.',
                'Clicked is the share of people who received it and clicked at least one link. Total clicks include people clicking more than once.',
                'Changes in a rate are shown in percentage points: 30% to 33% is up 3 percentage points.',
                'Comparisons skip test sends to fewer than 20 people.',
                'Unsubscribed people stop receiving BlckBx marketing emails. Their names are shown only here, to staff.',
              ]}
            />
          </>
        )}
      </div>
    </>
  );
}
