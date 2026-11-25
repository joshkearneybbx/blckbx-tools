'use client';

import Link from 'next/link';
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  Download,
  Info,
  Minus,
  PlugZap,
} from 'lucide-react';
import type { ChangeDescription } from '@/lib/marketing/compare';
import {
  EARLIEST_DATE,
  LAUNCH_DATE,
  londonToday,
  parseCustomRange,
  PERIOD_OPTIONS,
  type CustomRange,
  type MarketingPeriod,
  type MarketingPeriodKey,
} from '@/lib/marketing/period';

// ------------------------------------------------------------------ layout

export function PageHeader({
  title,
  subtitle,
  controls,
}: {
  title: string;
  subtitle?: ReactNode;
  controls?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="min-w-0">
        <p className="text-[12px] font-medium uppercase leading-4 tracking-[0.2em] text-sand-700">Marketing dashboard</p>
        <h1 className="mt-2 font-serif text-[34px] font-normal leading-[40px] text-ink sm:text-[44px] sm:leading-[48px]">{title}</h1>
        {subtitle && <div className="mt-2 text-[15px] leading-6 text-grey-800">{subtitle}</div>}
      </div>
      {controls && <div className="flex flex-wrap items-end gap-3">{controls}</div>}
    </header>
  );
}

export function Card({
  title,
  aside,
  action,
  children,
  className = '',
  labelledBy,
}: {
  title: ReactNode;
  /** Small text after the title, e.g. "(blckbx.co.uk)" */
  aside?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  const generated = useId();
  const id = labelledBy ?? generated;
  return (
    <section aria-labelledby={id} className={`@container flex min-w-0 flex-col rounded-lg border border-sand-300 bg-white p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="font-serif text-[26px] font-normal leading-[32px] text-ink sm:text-[28px] sm:leading-[34px]">
          {title}
          {aside && <span className="ml-2 font-serif text-[20px] text-sand-700">{aside}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function DetailsLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline decoration-sand-400 underline-offset-4 hover:decoration-ink"
    >
      {children}
      <ArrowRight aria-hidden size={15} />
    </Link>
  );
}

// ------------------------------------------------------------------ numbers

const TONE_TEXT = { good: 'text-positive', bad: 'text-negative', neutral: 'text-sand-800' } as const;

/** "↑ Up 20% on September (15)": arrow shows movement, colour shows whether it's good. */
export function ComparisonLine({ change, stacked = false, className = '' }: { change: ChangeDescription; stacked?: boolean; className?: string }) {
  if (change.movement === 'none') {
    return <p className={`text-[13px] leading-[18px] text-sand-800 ${className}`}>{change.headline}</p>;
  }
  const Icon = change.movement === 'up' ? ArrowUp : change.movement === 'down' ? ArrowDown : Minus;
  return (
    <p className={`text-[13px] leading-[18px] ${className}`}>
      <span className={`inline-flex items-center gap-1 font-semibold ${TONE_TEXT[change.tone]}`}>
        <Icon aria-hidden size={14} strokeWidth={2.25} className="shrink-0" />
        {change.headline}
      </span>
      {stacked ? <br /> : ' '}
      <span className="text-sand-800">{change.context}</span>
    </p>
  );
}

/** A compact figure inside a channel card. */
export function MetricTile({
  value,
  label,
  eyebrow,
  change,
  note,
}: {
  value: ReactNode;
  label: ReactNode;
  /** Shown above the value, e.g. the button text "Become a member" */
  eyebrow?: ReactNode;
  change?: ChangeDescription;
  note?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg bg-sand-100 p-4">
      {eyebrow && <p className="mb-1.5 text-[13px] font-semibold leading-[18px] text-ink [overflow-wrap:anywhere]">{eyebrow}</p>}
      <p className="figures font-serif text-[32px] font-medium leading-9 text-ink">{value}</p>
      <p className="mt-0.5 text-[14px] leading-5 text-grey-800">{label}</p>
      {note && <p className="mt-1 text-[13px] leading-[18px] text-sand-800">{note}</p>}
      {change && <ComparisonLine change={change} stacked className="mt-auto pt-3" />}
    </div>
  );
}

/** A labelled dropdown for choosing what a chart shows. */
export function MetricSelect<T extends string>({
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
    <div className="relative w-full min-w-0 @min-[440px]:w-auto">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-11 w-full max-w-full cursor-pointer appearance-none rounded-lg border border-sand-300 bg-white pl-3.5 pr-10 text-[14px] font-medium text-ink hover:border-sand-700"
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

/** A headline figure on a channel page. `lead` gives business outcomes more weight. */
export function StatCard({
  label,
  value,
  unit,
  support,
  change,
  lead = false,
}: {
  label: string;
  value: ReactNode;
  /** What the number counts: "people", "times" */
  unit?: ReactNode;
  support?: ReactNode;
  change?: ChangeDescription;
  lead?: boolean;
}) {
  return (
    <div className={`flex min-w-0 flex-col rounded-lg border p-5 ${lead ? 'border-sand-600 bg-white' : 'border-sand-300 bg-white'}`}>
      <p className="text-[14px] font-semibold leading-5 text-ink">{label}</p>
      <p className={`figures mt-2 font-serif font-medium text-ink ${lead ? 'text-[44px] leading-[48px]' : 'text-[38px] leading-[44px]'}`}>{value}</p>
      {unit && <p className="text-[14px] leading-5 text-grey-800">{unit}</p>}
      {support && <p className="mt-1.5 text-[13px] leading-[18px] text-sand-800">{support}</p>}
      {change && <ComparisonLine change={change} className="mt-auto pt-4" />}
    </div>
  );
}

/** Ranked horizontal bars with labels and counts. Bars start at zero. */
export function RankedBarList({
  rows,
  unit,
  empty,
}: {
  rows: { label: ReactNode; value: number; key?: string }[];
  /** [singular, plural], e.g. ['person', 'people'] */
  unit: [string, string];
  empty: string;
}) {
  if (!rows.length) return <p className="text-[14px] leading-[21px] text-sand-800">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.key ?? i}>
          <div className="flex items-baseline justify-between gap-4 text-[14px] leading-5">
            <span className="min-w-0 text-ink [overflow-wrap:anywhere]">{r.label}</span>
            <span className="figures shrink-0 font-semibold text-ink">
              {r.value.toLocaleString('en-GB')} <span className="font-normal text-sand-800">{r.value === 1 ? unit[0] : unit[1]}</span>
            </span>
          </div>
          <div aria-hidden className="mt-1.5 h-2 rounded-full bg-sand-100">
            <div className="h-2 rounded-full bg-sand-700" style={{ width: `${Math.max(2, (100 * r.value) / max)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A real problem worth passing on. Kept for genuine issues so it keeps its weight. */
export function AttentionNote({ title = 'Worth checking', children }: { title?: string; children: ReactNode }) {
  return (
    <div role="note" className="flex gap-3 rounded-lg border border-[#e3c7bf] bg-[#fbf3f0] p-4 text-[14px] leading-[21px] text-grey-800">
      <AlertTriangle aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-negative" />
      <div className="min-w-0">
        <p className="font-semibold text-ink">{title}</p>
        <div className="mt-1">{children}</div>
      </div>
    </div>
  );
}

/** Fuller definitions, collapsed so they don't compete with the numbers. */
export function AboutNumbers({ points }: { points: string[] }) {
  if (!points.length) return null;
  return (
    <details className="group rounded-lg border border-sand-300 bg-white">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2.5 px-5 text-[15px] font-semibold text-ink">
        <Info aria-hidden size={18} strokeWidth={1.75} />
        About these numbers
        <ChevronDown aria-hidden size={18} className="ml-auto text-sand-800 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="list-disc space-y-2 px-5 pb-5 pl-10 text-[14px] leading-[21px] text-grey-800 marker:text-sand-600">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </details>
  );
}

// ------------------------------------------------------------------ states

export function Skeleton({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden style={style} className={`animate-pulse rounded-lg bg-sand-100 ${className}`} />;
}

export function LoadingState({ label, rows = 3, tiles = false, height }: { label: string; rows?: number; tiles?: boolean; height?: number }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading {label}…</span>
      {height ? (
        <Skeleton className="w-full" style={{ height }} />
      ) : tiles ? (
        <div className="grid grid-cols-2 gap-3 @min-[480px]:grid-cols-3">
          {Array.from({ length: rows }).map((_, i) => (
            <Skeleton key={i} className="h-[132px]" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      )}
    </div>
  );
}

type StateKind = 'not_connected' | 'not_tracked' | 'no_data' | 'empty';

const STATE_ICON = { not_connected: PlugZap, not_tracked: Info, no_data: Info, empty: Info } as const;

/** Calm, neutral explanation for missing data. Never shows a fake 0. */
export function DataState({ kind, title, children }: { kind: StateKind; title: string; children?: ReactNode }) {
  const Icon = STATE_ICON[kind];
  return (
    <div className="flex gap-3 rounded-lg bg-sand-100 p-4 text-[14px] leading-[21px] text-grey-800">
      <Icon aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-sand-800" />
      <div className="min-w-0">
        <p className="font-semibold text-ink">{title}</p>
        {children && <div className="mt-1">{children}</div>}
      </div>
    </div>
  );
}

export function ErrorState({ what, detail, onRetry }: { what: string; detail?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-[#e3c7bf] bg-[#fbf3f0] p-4 text-[14px] leading-[21px] text-grey-800">
      <AlertCircle aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-negative" />
      <div className="min-w-0">
        <p className="font-semibold text-ink">We couldn&apos;t load {what}</p>
        {detail && <p className="mt-1">{detail}</p>}
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex min-h-11 items-center text-[14px] font-semibold text-ink underline underline-offset-4"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ controls

const isoToday = () => new Date(londonToday()).toISOString().slice(0, 10);

/**
 * Period choice. "Choose dates…" opens two date fields; nothing reloads
 * until the dates are applied.
 */
export function PeriodPicker({
  choice,
  onChange,
}: {
  choice: { key: MarketingPeriodKey; range: CustomRange | null };
  onChange: (key: MarketingPeriodKey, range?: CustomRange | null) => void;
}) {
  const id = useId();
  const [picking, setPicking] = useState(false);
  const showDates = picking || choice.key === 'custom';
  const today = isoToday();
  const [from, setFrom] = useState(choice.range?.from ?? LAUNCH_DATE);
  const [to, setTo] = useState(choice.range?.to ?? today);
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    const range = parseCustomRange(from, to);
    if (!range) {
      setError(from > to ? 'The start date must be on or before the end date.' : 'Choose a start and end date.');
      return;
    }
    setError(null);
    setPicking(false);
    onChange('custom', range);
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="relative">
        <label htmlFor={id} className="sr-only">
          Reporting period
        </label>
        <CalendarDays aria-hidden size={18} strokeWidth={1.6} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink" />
        <select
          id={id}
          value={showDates ? 'custom' : choice.key}
          onChange={(e) => {
            const key = e.target.value as MarketingPeriodKey;
            if (key === 'custom') {
              setPicking(true);
              return;
            }
            setPicking(false);
            setError(null);
            onChange(key);
          }}
          className="h-11 min-w-[208px] cursor-pointer appearance-none rounded-lg border border-sand-300 bg-white pl-11 pr-10 text-[14px] font-medium text-ink hover:border-sand-700"
        >
          {PERIOD_OPTIONS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sand-800" />
      </div>

      {showDates && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          <label className="flex flex-col text-[12px] font-medium text-sand-800">
            From
            <input
              type="date"
              value={from}
              min={EARLIEST_DATE}
              max={today}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1 h-11 rounded-lg border border-sand-300 bg-white px-3 text-[14px] text-ink"
            />
          </label>
          <label className="flex flex-col text-[12px] font-medium text-sand-800">
            To
            <input
              type="date"
              value={to}
              min={EARLIEST_DATE}
              max={today}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 h-11 rounded-lg border border-sand-300 bg-white px-3 text-[14px] text-ink"
            />
          </label>
          <button type="submit" className="h-11 rounded-lg border border-ink bg-white px-4 text-[14px] font-medium text-ink hover:bg-sand-100">
            Show
          </button>
          {error && (
            <p id={`${id}-error`} role="alert" className="basis-full text-[13px] text-negative">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

/** "Since launch: 7–25 November 2026 · Running totals" or "… · Compared with …" */
export function PeriodSubtitle({ p }: { p: MarketingPeriod }) {
  return (
    <p>
      <span className="whitespace-nowrap">
        {p.key === 'since_launch' && 'Since launch: '}
        {p.key === 'last_week' && 'Last week: '}
        {p.rangeText}
        {p.partial && ' (so far)'}
      </span>{' '}
      <span aria-hidden>·</span>{' '}
      {p.comparable ? (
        <>
          Compared with <span className="whitespace-nowrap">{p.compareRangeText}</span>
        </>
      ) : (
        'Running totals, so there is no comparison'
      )}
    </p>
  );
}

/** The report action has its place in the header; the PDF itself is the next build step. */
export function DownloadReportButton() {
  const [told, setTold] = useState(false);
  const hint = useId();
  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={hint}
        onClick={() => setTold(true)}
        className="inline-flex h-11 items-center gap-2.5 rounded-lg bg-ink px-4 text-[14px] font-medium text-sand-50"
      >
        <Download aria-hidden size={18} strokeWidth={1.75} />
        Download report
        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sand-200">Soon</span>
      </button>
      <p id={hint} aria-live="polite" className={told ? 'mt-2 max-w-[260px] text-right text-[13px] leading-[18px] text-sand-800' : 'sr-only'}>
        The monthly PDF report is being built next.
      </p>
    </div>
  );
}
