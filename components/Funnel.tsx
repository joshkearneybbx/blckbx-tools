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
  state?: 'ok' | 'not_instrumented';
}

export function Funnel({ current, previous }: { current: FunnelData; previous: FunnelData }) {
  if (current.state === 'not_instrumented') {
    return <p className="wash px-3 py-3 text-sm leading-6 text-[#404040]" role="status">Funnel not tracked: verify the marketing-site project, ordered event definitions and conversion event before reporting rates.</p>;
  }
  const top = current.steps[0]?.count ?? 0;
  const grew =
    current.largestDrop && previous.largestDrop
      ? current.largestDrop.dropPoints - previous.largestDrop.dropPoints
      : null;

  return (
    <div>
      <ol className="space-y-3">
        {current.steps.map((s, i) => {
          const isDropStep =
            current.largestDrop &&
            i > 0 &&
            current.steps[i - 1] &&
            current.steps[i - 1].step === current.largestDrop.from;
          return (
            <li key={s.step}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-[#171717]">
                  {i + 1}. {s.step}
                </span>
                <span className="tabular-nums text-[#404040]">
                  {formatNumber(s.count)}
                  {s.conversionFromPrev != null && (
                    <span className="ml-2 text-xs text-[#696969]">
                      {formatPct(s.conversionFromPrev, 0)} continued
                    </span>
                  )}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full bg-[#e7e5e4]">
                <div
                  className="h-3"
                  style={{
                    width: `${top > 0 ? Math.max(1, (s.count / top) * 100) : 1}%`,
                    background: isDropStep ? 'var(--neg)' : '#171717',
                  }}
                />
              </div>
            </li>
          );
        })}
      </ol>
      {current.largestDrop && (
        <p
          className="mt-4 px-3 py-2 text-xs"
          style={{ background: 'var(--wash)', color: 'var(--neg)' }}
        >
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
