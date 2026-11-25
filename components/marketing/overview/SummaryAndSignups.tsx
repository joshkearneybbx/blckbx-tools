'use client';

import { CircleAlert, Info, PlugZap } from 'lucide-react';
import { describeCountChange, formatCount } from '@/lib/marketing/compare';
import type { MarketingPeriod } from '@/lib/marketing/period';
import type { SignupLine } from '@/lib/marketing/sources';
import type { MonthlySummary } from '@/lib/marketing/summary';
import type { Loaded } from '../hooks';
import { Card, ComparisonLine, ErrorState, LoadingState, Skeleton } from '../ui';

// ------------------------------------------------------------------ summary

export function SummaryStrip({ q }: { q: Loaded<MonthlySummary & { period: MarketingPeriod }> }) {
  return (
    <section
      aria-labelledby="summary-headline"
      aria-busy={q.loading}
      className="grid gap-x-10 gap-y-3 rounded-lg bg-sand-100 px-6 py-6 sm:px-8 sm:py-7 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center"
    >
      {q.error ? (
        <div className="md:col-span-2">
          <ErrorState what="this period's summary" detail={q.error} onRetry={q.retry} />
        </div>
      ) : q.loading || !q.data ? (
        <>
          <h2 id="summary-headline" className="sr-only">
            Summary loading
          </h2>
          <Skeleton className="h-11 w-4/5 bg-sand-200" />
          <Skeleton className="h-12 bg-sand-200" />
        </>
      ) : (
        <>
          <h2 id="summary-headline" className="font-serif text-[30px] font-normal leading-9 text-ink sm:text-[36px] sm:leading-[42px]">
            {q.data.headline}
          </h2>
          <div className="space-y-1.5 text-[15px] leading-6 text-grey-800 md:border-l md:border-sand-300 md:pl-10">
            {q.data.sentences.map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ sign-ups

const STATUS_COPY = {
  not_connected: { label: 'Not connected yet', Icon: PlugZap },
  no_data: { label: 'No data for this period', Icon: Info },
  error: { label: "Couldn't load", Icon: CircleAlert },
} as const;

function SignupRow({ line, compareLabel, lead }: { line: SignupLine; compareLabel: string; lead: boolean }) {
  const label = (
    <p className={`text-ink ${lead ? 'text-[16px] font-semibold leading-6' : 'text-[15px] font-semibold leading-[22px]'}`}>
      {line.label} <span className="font-normal text-grey-800">({line.source})</span>
    </p>
  );

  if (line.status !== 'ok') {
    const s = STATUS_COPY[line.status];
    return (
      <li className="grid grid-cols-1 gap-x-6 gap-y-2 py-4 @md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          {label}
          <p className="mt-1 text-[13px] leading-[18px] text-sand-800">{line.message}</p>
        </div>
        <p
          className={`inline-flex h-fit w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium @md:justify-self-end ${
            line.status === 'error' ? 'bg-[#fbf3f0] text-negative' : 'bg-sand-100 text-sand-800'
          }`}
        >
          <s.Icon aria-hidden size={14} />
          {s.label}
        </p>
      </li>
    );
  }

  const change = describeCountChange(line.count.value, line.count.previous, { compareLabel });
  const lists = (line.detail ?? []).filter((d) => d.count.value !== null && d.count.value > 0);
  return (
    <li className="grid grid-cols-1 gap-x-6 gap-y-1 py-4 @md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0 self-center">
        {label}
        {line.detail && (
          <p className="mt-1 text-[13px] leading-[18px] text-sand-800">
            {lists.length ? lists.map((d) => `${d.label}: ${formatCount(d.count.value)}`).join(' · ') : 'No new contacts on any list'}
          </p>
        )}
      </div>
      <div className="@md:text-right">
        <p className={`figures font-serif font-medium text-ink ${lead ? 'text-[44px] leading-[48px]' : 'text-[34px] leading-10'}`}>
          {formatCount(line.count.value)}
        </p>
        <ComparisonLine change={change} className="mt-0.5" />
      </div>
    </li>
  );
}

export function SignupsCard({ q }: { q: Loaded<{ period: MarketingPeriod; lines: SignupLine[] }> }) {
  return (
    <Card title="Sign-ups and new contacts">
      {q.error ? (
        <ErrorState what="sign-ups" detail={q.error} onRetry={q.retry} />
      ) : q.loading || !q.data ? (
        <LoadingState label="sign-ups" rows={4} />
      ) : (
        <>
          <ul className="divide-y divide-sand-300 border-y border-sand-300">
            {q.data.lines.map((line, i) => (
              <SignupRow key={line.key} line={line} lead={i === 0} compareLabel={q.data!.period.compareLabel} />
            ))}
          </ul>
          <p className="mt-4 flex gap-2 text-[13px] leading-[18px] text-sand-800">
            <Info aria-hidden size={15} className="mt-px shrink-0" />
            One person can appear in more than one row, so these are not added together.
          </p>
        </>
      )}
    </Card>
  );
}
