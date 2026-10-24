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
import { formatDateLondon } from '@/lib/dateRange';

export interface TrafficPoint {
  date: string;
  visitors: number | null;
  organicClicks: number | null;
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

export function TrafficChart({ points, markers = [], showGscSeries }: TrafficChartProps) {
  const summary = `Daily visitors${showGscSeries ? ' and organic clicks' : ''}: ${points
    .map((p) => `${formatDateLondon(p.date)} ${p.visitors ?? 0} visitors${p.organicClicks != null ? `, ${p.organicClicks} clicks` : ''}`)
    .join('; ')}`;

  return (
    <div>
      <div role="img" aria-label={summary} className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => formatDateLondon(d)}
              tick={{ fontSize: 11 }}
              minTickGap={28}
            />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip
              labelFormatter={(d) => formatDateLondon(String(d), { year: 'numeric' })}
              formatter={(value, name) => [
                typeof value === 'number' ? value.toLocaleString('en-GB') : String(value ?? ''),
                name === 'visitors' ? 'Visitors' : 'Organic clicks',
              ]}
            />
            <Legend formatter={(value) => (value === 'visitors' ? 'Visitors (PostHog)' : 'Organic clicks (GSC)')} />
            <Line
              type="monotone"
              dataKey="visitors"
              stroke="#4f46e5"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            {showGscSeries && (
              <Line
                type="monotone"
                dataKey="organicClicks"
                stroke="#059669"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
                isAnimationActive={false}
                connectNulls
              />
            )}
            {markers.map((m) => {
              const point = points.find((p) => p.date === m.date);
              if (!point || point.visitors == null) return null;
              return (
                <ReferenceDot
                  key={`${m.date}-${m.label}`}
                  x={m.date}
                  y={point.visitors}
                  r={5}
                  fill="#f59e0b"
                  stroke="#fff"
                  strokeWidth={1.5}
                  label={{ value: '▲', position: 'top', fontSize: 10, fill: '#f59e0b' }}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {markers.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-500">
          {markers.map((m) => (
            <li key={`${m.date}-${m.label}`}>
              <span className="mr-1 text-amber-500" aria-hidden>
                ▲
              </span>
              {formatDateLondon(m.date)} — {m.label}
            </li>
          ))}
        </ul>
      )}
      <details className="mt-2 text-xs text-zinc-500">
        <summary>Accessible data table</summary>
        <div className="max-h-64 overflow-auto">
          <table className="mt-1 w-full text-left">
            <thead>
              <tr>
                <th className="pr-2 font-medium">Date</th>
                <th className="pr-2 font-medium">Visitors</th>
                <th className="font-medium">Organic clicks</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.date}>
                  <td className="pr-2">{formatDateLondon(p.date)}</td>
                  <td className="pr-2 tabular-nums">{p.visitors ?? 'n/a'}</td>
                  <td className="tabular-nums">{p.organicClicks ?? 'n/a'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
