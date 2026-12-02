'use client';

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useState } from 'react';
import { formatDateLondon } from '@/lib/dateRange';

export interface TrafficPoint {
  date: string;
  visitors: number | null;
  organicClicks: number | null;
  impressions?: number | null;
}

export interface ShipMarker {
  date: string;
  label: string;
}

interface TrafficChartProps {
  points: TrafficPoint[];
  markers?: ShipMarker[];
  showGscSeries: boolean;
}

const INK = '#171717';
const TAUPE = '#898479';
const LINE = '#e7e5e4';

export function TrafficChart({ points, markers = [], showGscSeries }: TrafficChartProps) {
  const [metric, setMetric] = useState<'visitors' | 'organicClicks' | 'impressions'>(showGscSeries ? 'organicClicks' : 'visitors');
  const canVisitors = points.some((p) => p.visitors != null);
  const canClicks = showGscSeries && points.some((p) => p.organicClicks != null);
  const canImpressions = showGscSeries && points.some((p) => p.impressions != null);
  const activeMetric = metric === 'organicClicks' && !canClicks ? (canVisitors ? 'visitors' : 'impressions') : metric === 'impressions' && !canImpressions ? (canClicks ? 'organicClicks' : 'visitors') : metric === 'visitors' && !canVisitors ? (canClicks ? 'organicClicks' : 'impressions') : metric;
  const label = activeMetric === 'visitors' ? 'Tracked people (PostHog)' : activeMetric === 'organicClicks' ? 'Organic clicks (Search Console)' : 'Search impressions (Search Console)';
  const summary = `Daily ${label}: ${points
    .map((p) => `${formatDateLondon(p.date)} ${p[activeMetric] ?? 0}`)
    .join('; ')}`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Traffic metric">
        {canClicks && (
          <button type="button" className={activeMetric === 'organicClicks' ? 'chip chip-active' : 'chip'} aria-pressed={activeMetric === 'organicClicks'} onClick={() => setMetric('organicClicks')}>
            Organic clicks
          </button>
        )}
        {canVisitors && (
          <button type="button" className={activeMetric === 'visitors' ? 'chip chip-active' : 'chip'} aria-pressed={activeMetric === 'visitors'} onClick={() => setMetric('visitors')}>
            Tracked people
          </button>
        )}
        {canImpressions && (
          <button type="button" className={activeMetric === 'impressions' ? 'chip chip-active' : 'chip'} aria-pressed={activeMetric === 'impressions'} onClick={() => setMetric('impressions')}>
            Impressions
          </button>
        )}
      </div>
      <div role="img" aria-label={summary} className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={LINE} />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => formatDateLondon(d)}
              tick={{ fontSize: 11, fill: '#696969' }}
              tickLine={{ stroke: LINE }}
              axisLine={{ stroke: LINE }}
              minTickGap={28}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#696969' }}
              tickLine={{ stroke: LINE }}
              axisLine={{ stroke: LINE }}
              allowDecimals={false}
            />
            <Tooltip
              labelFormatter={(d) => formatDateLondon(String(d), { year: 'numeric' })}
              formatter={(value) => [
                typeof value === 'number' ? value.toLocaleString('en-GB') : String(value ?? ''),
                label,
              ]}
              contentStyle={{
                borderRadius: 0,
                border: `1px solid ${LINE}`,
                boxShadow: 'none',
                fontSize: 12,
              }}
            />
            <Legend formatter={() => label} />
            <Line
              type="linear"
              dataKey={activeMetric}
              stroke={activeMetric === 'visitors' ? INK : activeMetric === 'organicClicks' ? TAUPE : '#bc5a3d'}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
            {markers.map((m) => {
              const point = points.find((p) => p.date === m.date);
              if (activeMetric !== 'visitors' || !point || point.visitors == null) return null;
              return (
                <ReferenceDot
                  key={`${m.date}-${m.label}`}
                  x={m.date}
                  y={point.visitors}
                  r={5}
                  fill={TAUPE}
                  stroke="#fff"
                  strokeWidth={1.5}
                  label={{ value: '◇', position: 'top', fontSize: 11, fill: TAUPE }}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {markers.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#696969]">
          {markers.map((m) => (
            <li key={`${m.date}-${m.label}`}>
              <span className="mr-1" style={{ color: TAUPE }} aria-hidden>
                ◇
              </span>
              {formatDateLondon(m.date)} — {m.label}
            </li>
          ))}
        </ul>
      )}
      <details className="mt-2 text-xs text-[#696969]">
        <summary>Accessible data table</summary>
        <div className="max-h-64 overflow-auto">
          <table className="mt-1 w-full text-left">
            <thead>
              <tr>
                <th className="pre-heading-sm pr-2">Date</th>
                <th className="pre-heading-sm pr-2">Visitors</th>
                <th className="pre-heading-sm pr-2">Organic clicks</th>
                <th className="pre-heading-sm">Impressions</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.date} className="border-t border-[#e7e5e4]">
                  <td className="pr-2">{formatDateLondon(p.date)}</td>
                  <td className="pr-2 tabular-nums">{p.visitors ?? 'n/a'}</td>
                  <td className="pr-2 tabular-nums">{p.organicClicks ?? 'n/a'}</td>
                  <td className="tabular-nums">{p.impressions ?? 'n/a'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
