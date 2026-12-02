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
      <path d={d} fill="none" stroke="#171717" strokeWidth="1.5" />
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
    <div className="surface p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="pre-heading-sm">{label}</p>
        <span className="pre-heading-sm opacity-70">{source}</span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div>
          <p
            className="text-[28px] font-semibold tabular-nums"
            style={{ color: 'var(--graphite)', lineHeight: 1.1 }}
          >
            {display}
          </p>
          <p
            className="mt-1 text-xs tabular-nums"
            style={{
              color:
                change == null
                  ? 'var(--muted)'
                  : good
                    ? 'var(--pos)'
                    : 'var(--neg)',
            }}
          >
            {change == null
              ? 'no previous data'
              : `${change > 0 ? '↑' : change < 0 ? '↓' : '→'} ${formatPct(Math.abs(change), 1)} vs previous`}
          </p>
        </div>
        <div>
          <Sparkline points={spark} label={`${label} sparkline`} />
        </div>
      </div>
    </div>
  );
}
