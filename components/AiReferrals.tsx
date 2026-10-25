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

const INK = '#171717';
const LINE = '#e7e5e4';

function Delta({ now, prev }: { now: number; prev: number }) {
  const change = pctChange(now, prev);
  if (change == null) return <span className="text-xs text-[#696969]">no previous data</span>;
  return (
    <span
      className="text-xs tabular-nums"
      style={{
        color: change > 0 ? 'var(--pos)' : change < 0 ? 'var(--neg)' : 'var(--muted)',
      }}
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
    <div className="space-y-5">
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
          <div key={k.label} className="wash p-3">
            <p className="pre-heading-sm">{k.label}</p>
            <p
              className="mt-1 text-[22px] font-semibold tabular-nums"
              style={{ color: 'var(--graphite)', lineHeight: 1.1 }}
            >
              {k.pct ? formatPct(k.now, 1) : formatNumber(k.now)}
            </p>
            <Delta now={k.now} prev={k.prev} />
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="heading-3 mb-2">By assistant</h3>
          {current.byAssistant.length === 0 ? (
            <p className="text-sm text-[#696969]">No AI-referred visits in this period.</p>
          ) : (
            <div
              role="img"
              aria-label={current.byAssistant.map((a) => `${a.assistant}: ${a.visitors} visitors`).join('; ')}
              className="h-40"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={current.byAssistant} layout="vertical" margin={{ left: 8, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={LINE} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#696969' }} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="assistant"
                    tick={{ fontSize: 11, fill: '#696969' }}
                    width={80}
                  />
                  <Tooltip
                    formatter={(v) => [formatNumber(Number(v)), 'Visitors']}
                    contentStyle={{ borderRadius: 0, border: `1px solid ${LINE}`, boxShadow: 'none', fontSize: 12 }}
                  />
                  <Bar dataKey="visitors" fill={INK} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div>
          <h3 className="heading-3 mb-2">Trend (visitors)</h3>
          <div
            role="img"
            aria-label={`AI-referred visitors trend: ${current.trend.map((t) => `${formatDateLondon(t.date)} ${t.visitors}`).join('; ')}`}
            className="h-40"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={current.trend} margin={{ left: -14, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={LINE} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d: string) => formatDateLondon(d)}
                  tick={{ fontSize: 10, fill: '#696969' }}
                  minTickGap={24}
                />
                <YAxis tick={{ fontSize: 11, fill: '#696969' }} allowDecimals={false} />
                <Tooltip
                  labelFormatter={(d) => formatDateLondon(String(d), { year: 'numeric' })}
                  formatter={(v) => [formatNumber(Number(v)), 'Visitors']}
                  contentStyle={{ borderRadius: 0, border: `1px solid ${LINE}`, boxShadow: 'none', fontSize: 12 }}
                />
                <Line type="monotone" dataKey="visitors" stroke={INK} strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div>
        <h3 className="heading-3 mb-2">Top landing pages</h3>
        {current.topLandingPages.length === 0 ? (
          <p className="text-sm text-[#696969]">No AI-referred landing pages in this period.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="pre-heading-sm px-2.5 pb-1">Path</th>
                <th className="pre-heading-sm px-2.5 pb-1 text-right">Visitors</th>
                <th className="pre-heading-sm px-2.5 pb-1 text-right">Signups</th>
              </tr>
            </thead>
            <tbody>
              {current.topLandingPages.map((p) => (
                <tr key={p.path} className="border-t border-[#e7e5e4]">
                  <td className="max-w-[280px] truncate px-2.5 py-1.5 text-[#404040]">{p.path}</td>
                  <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatNumber(p.visitors)}</td>
                  <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatNumber(p.signups)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="wash px-3 py-2 text-xs text-[#696969]">
        Only counts visits where the assistant sent a referrer. Many AI-driven visits show as Direct,
        so this is a floor, not a total.
      </p>
    </div>
  );
}
