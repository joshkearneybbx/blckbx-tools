import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { AlertCircle, ArrowDownRight, ArrowUpRight, Info, Minus, PlugZap } from "lucide-react";
import { MarketingApiError, PERIOD_OPTIONS, type Compared, type PeriodKey } from "./api";
import { describeChange, formatNumber } from "./format";
import "./marketing.css";

export const SECTIONS = [
  { slug: "", label: "Overview" },
  { slug: "website", label: "Website" },
  { slug: "email", label: "Email" },
  { slug: "blckbook", label: "BlckBook" },
  { slug: "search-social", label: "Search & social" },
  { slug: "blog", label: "Blog writer" },
] as const;

export function MarketingShell({
  title,
  intro,
  period,
  onPeriodChange,
  children,
}: {
  title: string;
  intro: string;
  period?: PeriodKey;
  onPeriodChange?: (p: PeriodKey) => void;
  children: ReactNode;
}) {
  const [location] = useLocation();
  const current = location.replace(/^\/marketing\/?/, "").split("/")[0];

  return (
    <div className="mkt">
      <div className="mkt-shell">
        <header className="mkt-header">
          <p className="mkt-preheading">Marketing</p>
          <div className="mkt-title-row">
            <div>
              <h1 className="mkt-title">{title}</h1>
              <p className="mkt-intro">{intro}</p>
            </div>
            {period && onPeriodChange && (
              <label className="mkt-period">
                <span>Showing</span>
                <select value={period} onChange={(e) => onPeriodChange(e.target.value as PeriodKey)}>
                  {PERIOD_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <nav className="mkt-tabs" aria-label="Marketing sections">
            {SECTIONS.map((s) => (
              <Link
                key={s.slug}
                href={s.slug ? `/marketing/${s.slug}` : "/marketing"}
                className={`mkt-tab${current === s.slug ? " is-active" : ""}`}
                aria-current={current === s.slug ? "page" : undefined}
              >
                {s.label}
              </Link>
            ))}
          </nav>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Section({ title, hint, children, action }: { title: string; hint?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mkt-section">
      <div className="mkt-section-head">
        <div>
          <h2 className="mkt-section-title">{title}</h2>
          {hint && <p className="mkt-section-hint">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="mkt-stats">{children}</div>;
}

/** One headline number with a plain-English comparison underneath. */
export function Stat({
  label,
  value,
  display,
  compare,
  compareLabel,
  lowerIsBetter,
  help,
}: {
  label: string;
  value?: Compared;
  /** Pre-formatted value (e.g. "42%" or "3 min"); defaults to the number. */
  display?: string;
  compare?: boolean;
  compareLabel?: string;
  lowerIsBetter?: boolean;
  help?: string;
}) {
  const change = value && compare !== false && compareLabel ? describeChange(value, compareLabel, lowerIsBetter) : null;
  const Icon = change?.tone === "good" ? ArrowUpRight : change?.tone === "bad" ? ArrowDownRight : Minus;
  return (
    <div className="mkt-stat">
      <p className="mkt-stat-label">{label}</p>
      <p className="mkt-stat-value">{display ?? formatNumber(value?.value)}</p>
      {change?.text && (
        <p className={`mkt-stat-change is-${change.tone}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
          {change.text}
        </p>
      )}
      {help && <p className="mkt-stat-help">{help}</p>}
    </div>
  );
}

/** A labelled horizontal bar list, for "where people came from" and "top links". */
export function BarList({
  rows,
  valueLabel,
  empty = "Nothing to show yet.",
}: {
  rows: { label: ReactNode; value: number; note?: ReactNode }[];
  valueLabel?: string;
  empty?: string;
}) {
  if (!rows.length) return <p className="mkt-empty">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="mkt-bars">
      {rows.map((r, i) => (
        <li key={i} className="mkt-bar-row">
          <div className="mkt-bar-text">
            <span className="mkt-bar-label">{r.label}</span>
            <span className="mkt-bar-value">
              {formatNumber(r.value)}
              {valueLabel ? ` ${valueLabel}` : ""}
            </span>
          </div>
          <div className="mkt-bar-track" aria-hidden>
            <div className="mkt-bar-fill" style={{ width: `${Math.max(2, (100 * r.value) / max)}%` }} />
          </div>
          {r.note && <p className="mkt-bar-note">{r.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export function Notes({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <ul className="mkt-notes">
      {notes.map((n) => (
        <li key={n}>
          <Info className="h-4 w-4 shrink-0" aria-hidden />
          <span>{n}</span>
        </li>
      ))}
    </ul>
  );
}

export function NotConnected({ what, children }: { what: string; children?: ReactNode }) {
  return (
    <div className="mkt-callout">
      <PlugZap className="h-5 w-5 shrink-0" aria-hidden />
      <div>
        <p className="mkt-callout-title">{what} isn't connected yet</p>
        {children && <div className="mkt-callout-body">{children}</div>}
      </div>
    </div>
  );
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof MarketingApiError || error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div className="mkt-callout is-error" role="alert">
      <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />
      <div>
        <p className="mkt-callout-title">We couldn't load this</p>
        <p className="mkt-callout-body">{message}</p>
        {onRetry && (
          <button type="button" className="mkt-text-button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="mkt-stats" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="mkt-stat mkt-skeleton" />
      ))}
    </div>
  );
}
