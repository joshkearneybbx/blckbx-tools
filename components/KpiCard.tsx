'use client';

import { formatNumber, formatPct, pctChange } from '@/lib/dateRange';

export interface SparkPoint {
  date: string;
  value: number;
}

function Sparkline({ points, label }: { points: SparkPoint[]; label: string }) {
  if (points.length === 0) return null;
  const w = 96;
  const h = 28;
  const max = Math.max(...points.map((p) => p.value), 1);
  const step = points.length > 1 ? w / (points.length - 1) : w;
  const d = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(h - (p.value / max) * (h - 2) - 1).toFixed(1)}`)
    .join(' ');
  return (
    <svg width={w} height={h} role="img" aria-label={`${label} trend: ${points.map((p) => p.value).join(', ')}`}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

interface KpiCardProps {
  label: string;
  value: number;
  format: 'number' | 'pct';
  previous: number;
  spark: SparkPoint[];
  source: string;
  /** invert the change colour (e.g. for metrics where down is good) */
  invert?: boolean;
}

export function KpiCard({ label, value, format, previous, spark, source, invert }: KpiCardProps) {
  const change = pctChange(value, previous);
  const good = change != null && (invert ? change < 0 : change > 0);
  const display = format === 'pct' ? formatPct(value, 1) : formatNumber(value);
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</p>
        <span className="text-[10px] uppercase tracking-wide text-zinc-400">{source}</span>
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <div>
          <p className="text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{display}</p>
          <p
            className={`mt-0.5 text-xs tabular-nums ${
              change == null
                ? 'text-zinc-400'
                : good
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
            }`}
          >
            {change == null
              ? 'no previous data'
              : `${change > 0 ? '↑' : change < 0 ? '↓' : '→'} ${formatPct(Math.abs(change), 1)} vs previous`}
          </p>
        </div>
        <div className="text-zinc-400">
          <Sparkline points={spark} label={`${label} sparkline`} />
        </div>
      </div>
    </div>
  );
}
