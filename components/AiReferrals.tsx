'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateLondon, formatNumber, formatPct, pctChange } from '@/lib/dateRange';

export interface AiReferralsData {
  visitors: number;
  signups: number;
  conversion: number;
  byAssistant: { assistant: string; visitors: number }[];
  topLandingPages: { path: string; visitors: number; signups: number }[];
  trend: { date: string; visitors: number }[];
}

function Delta({ now, prev }: { now: number; prev: number }) {
  const change = pctChange(now, prev);
  if (change == null) return <span className="text-xs text-zinc-400">no previous data</span>;
  return (
    <span
      className={`text-xs tabular-nums ${
        change > 0
          ? 'text-emerald-600 dark:text-emerald-400'
          : change < 0
            ? 'text-red-600 dark:text-red-400'
            : 'text-zinc-400'
      }`}
    >
      {change > 0 ? '↑' : change < 0 ? '↓' : '→'} {formatPct(Math.abs(change), 1)} vs previous
    </span>
  );
}

export function AiReferrals({
  current,
  previous,
}: {
  current: AiReferralsData;
  previous: AiReferralsData;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Visitors', now: current.visitors, prev: previous.visitors, pct: false },
          { label: 'Signups', now: current.signups, prev: previous.signups, pct: false },
          {
            label: 'Conversion',
            now: current.conversion,
            prev: previous.conversion,
            pct: true,
          },
        ].map((k) => (
          <div key={k.label} className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-800/60">
            <p className="text-xs uppercase tracking-wide text-zinc-500">{k.label}</p>
            <p className="text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {k.pct ? formatPct(k.now, 1) : formatNumber(k.now)}
            </p>
            <Delta now={k.now} prev={k.prev} />
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="mb-1 text-xs font-medium text-zinc-500">By assistant</h3>
          {current.byAssistant.length === 0 ? (
            <p className="text-sm text-zinc-400">No AI-referred visits in this period.</p>
          ) : (
            <div role="img" aria-label={current.byAssistant.map((a) => `${a.assistant}: ${a.visitors} visitors`).join('; ')} className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={current.byAssistant} layout="vertical" margin={{ left: 8, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="assistant" tick={{ fontSize: 11 }} width={80} />
                  <Tooltip formatter={(v) => [formatNumber(Number(v)), 'Visitors']} />
                  <Bar dataKey="visitors" fill="#7c3aed" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div>
          <h3 className="mb-1 text-xs font-medium text-zinc-500">Trend (visitors)</h3>
          <div role="img" aria-label={`AI-referred visitors trend: ${current.trend.map((t) => `${formatDateLondon(t.date)} ${t.visitors}`).join('; ')}`} className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={current.trend} margin={{ left: -14, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="date" tickFormatter={(d: string) => formatDateLondon(d)} tick={{ fontSize: 10 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  labelFormatter={(d) => formatDateLondon(String(d), { year: 'numeric' })}
                  formatter={(v) => [formatNumber(Number(v)), 'Visitors']}
                />
                <Line type="monotone" dataKey="visitors" stroke="#7c3aed" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-1 text-xs font-medium text-zinc-500">Top landing pages</h3>
        {current.topLandingPages.length === 0 ? (
          <p className="text-sm text-zinc-400">No AI-referred landing pages in this period.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-zinc-400">
                <th className="pb-1 font-medium">Path</th>
                <th className="pb-1 text-right font-medium">Visitors</th>
                <th className="pb-1 text-right font-medium">Signups</th>
              </tr>
            </thead>
            <tbody>
              {current.topLandingPages.map((p) => (
                <tr key={p.path} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="max-w-[280px] truncate py-1 text-zinc-700 dark:text-zinc-300">{p.path}</td>
                  <td className="py-1 text-right tabular-nums">{formatNumber(p.visitors)}</td>
                  <td className="py-1 text-right tabular-nums">{formatNumber(p.signups)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:bg-zinc-800/60">
        Only counts visits where the assistant sent a referrer. Many AI-driven visits show as Direct,
        so this is a floor, not a total.
      </p>
    </div>
  );
}
