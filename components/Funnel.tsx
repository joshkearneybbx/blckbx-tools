'use client';

import { formatNumber, formatPct } from '@/lib/dateRange';

interface FunnelStep {
  step: string;
  count: number;
  conversionFromPrev: number | null;
}

export interface FunnelData {
  steps: FunnelStep[];
  largestDrop: { from: string; to: string; dropPoints: number } | null;
}

export function Funnel({ current, previous }: { current: FunnelData; previous: FunnelData }) {
  const top = current.steps[0]?.count ?? 0;
  const grew =
    current.largestDrop && previous.largestDrop
      ? current.largestDrop.dropPoints - previous.largestDrop.dropPoints
      : null;

  return (
    <div>
      <ol className="space-y-2">
        {current.steps.map((s, i) => (
          <li key={s.step}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-100">
                {i + 1}. {s.step}
              </span>
              <span className="tabular-nums text-zinc-600 dark:text-zinc-300">
                {formatNumber(s.count)}
                {s.conversionFromPrev != null && (
                  <span className="ml-2 text-xs text-zinc-400">
                    {formatPct(s.conversionFromPrev, 0)} continued
                  </span>
                )}
              </span>
            </div>
            <div className="mt-1 h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800">
              <div
                className={`h-3 rounded ${
                  current.largestDrop &&
                  i > 0 &&
                  current.steps[i - 1] &&
                  current.steps[i - 1].step === current.largestDrop.from
                    ? 'bg-red-400'
                    : 'bg-indigo-500'
                }`}
                style={{ width: `${top > 0 ? Math.max(1, (s.count / top) * 100) : 1}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
      {current.largestDrop && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">
          <strong>Largest drop:</strong> {current.largestDrop.from} → {current.largestDrop.to} (
          {formatPct(current.largestDrop.dropPoints / 100, 0)} drop)
          {grew != null && grew > 5 && (
            <span className="ml-1 font-medium">(up {grew.toFixed(1)} points vs previous period)</span>
          )}
        </p>
      )}
    </div>
  );
}
