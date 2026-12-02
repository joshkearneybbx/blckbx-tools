'use client';

import { useId, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, type XAxisTickContentProps } from 'recharts';
import { ChevronDown, Info } from 'lucide-react';
import { formatCount } from '@/lib/marketing/compare';
import { TREND_METRICS, type TrendMetric, type TrendPoint, type TrendResponse } from '@/lib/marketing/trendPoints';
import { useMarketing } from '../hooks';
import { Card, DataState, ErrorState, LoadingState } from '../ui';

const INK = '#1d1c1b';
const SAND_200 = '#dbd7cf';
const SAND_300 = '#c6c2b8';
const SAND_700 = '#756f65';

function MetricSelect({ value, onChange }: { value: TrendMetric; onChange: (m: TrendMetric) => void }) {
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        Measure to show
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as TrendMetric)}
        className="h-11 max-w-full cursor-pointer appearance-none rounded-lg border border-sand-300 bg-white pl-3.5 pr-10 text-[14px] font-medium text-ink hover:border-sand-700"
      >
        {TREND_METRICS.map((m) => (
          <option key={m.key} value={m.key}>
            {m.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sand-800" />
    </div>
  );
}

/** Month name, plus "so far" or "no data" underneath so nothing depends on hovering. */
function MonthTick({ x, y, payload, points }: XAxisTickContentProps & { points: TrendPoint[] }) {
  const p = points[payload?.index ?? 0];
  const sub = !p ? '' : p.value === null ? 'no data' : !p.complete ? 'so far' : '';
  return (
    <g transform={`translate(${x ?? 0},${y ?? 0})`}>
      <text dy={14} textAnchor="middle" fill={SAND_700} fontSize={13}>
        {String(payload?.value ?? '')}
      </text>
      {sub && (
        <text dy={30} textAnchor="middle" fill={SAND_700} fontSize={11}>
          {sub}
        </text>
      )}
    </g>
  );
}

function ChartTooltip({ active, payload, unit }: { active?: boolean; payload?: { payload: TrendPoint }[]; unit: string }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="rounded-lg border border-sand-300 bg-white px-3 py-2 text-[13px] leading-[18px] text-ink shadow-sm">
      <p className="font-semibold">
        {p.label}
        {!p.complete && ' (so far)'}
      </p>
      <p>{p.value === null ? 'No data' : `${formatCount(p.value)} ${unit}`}</p>
      {p.note && <p className="text-sand-800">{p.note}</p>}
    </div>
  );
}

function Chart({ data }: { data: Extract<TrendResponse, { connected: true }> }) {
  const points = data.points;
  const first = points[0];
  const last = points[points.length - 1];
  const hasValues = points.some((p) => p.value !== null);
  const description = `Bar chart of ${data.label.toLowerCase()} per month, ${first.label} to ${last.label}. ${last.label} is incomplete.`;

  if (!hasValues) {
    return (
      <DataState kind="no_data" title="No figures for these months">
        Tracking for this measure started after {last.label}.
      </DataState>
    );
  }

  return (
    <>
      <div role="img" aria-label={description} className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 22, right: 4, left: -8, bottom: 6 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={SAND_200} />
            <XAxis
              dataKey="short"
              tickLine={false}
              axisLine={{ stroke: SAND_300 }}
              interval={0}
              height={40}
              tick={(props: XAxisTickContentProps) => <MonthTick {...props} points={points} />}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={Math.max(...points.map((p) => p.value ?? 0)) >= 1000 ? 56 : 44}
              tickFormatter={(v: number) => formatCount(v)}
              tick={{ fill: SAND_700, fontSize: 12 }}
            />
            <Tooltip cursor={{ fill: '#efece6' }} content={<ChartTooltip unit={data.unit} />} />
            <Bar dataKey="value" name={data.label} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
              {points.map((p) => (
                <Cell
                  key={p.month}
                  fill={p.complete ? SAND_700 : SAND_200}
                  stroke={p.complete ? undefined : SAND_700}
                  strokeDasharray={p.complete ? undefined : '4 3'}
                />
              ))}
              <LabelList
                dataKey="value"
                position="top"
                fill={INK}
                fontSize={12}
                formatter={(v: unknown) => (typeof v === 'number' ? formatCount(v) : '')}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] leading-[18px] text-sand-800">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-3 w-3 rounded-sm bg-sand-700" /> Complete month
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-3 w-3 rounded-sm border border-dashed border-sand-700 bg-sand-200" /> {last.label.split(' ')[0]} so far
        </span>
        {points.find((p) => p.note)?.note && <span>{points.find((p) => p.note)!.note}</span>}
      </div>

      {data.notes.length > 1 && (
        <ul className="mt-3 space-y-1 text-[13px] leading-[18px] text-grey-800">
          {data.notes.slice(1).map((n) => (
            <li key={n} className="flex gap-2">
              <Info aria-hidden size={15} className="mt-px shrink-0 text-sand-800" />
              {n}
            </li>
          ))}
        </ul>
      )}

      <details className="group mt-3 text-[14px]">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-ink underline decoration-sand-400 underline-offset-4">
          Show as a table
        </summary>
        <table className="mt-2 w-full text-[14px] leading-5">
          <caption className="sr-only">{data.label} per month</caption>
          <thead>
            <tr className="border-b border-sand-300 text-left text-[12px] font-semibold text-sand-800">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Month
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                {data.label}
              </th>
            </tr>
          </thead>
          <tbody className="figures">
            {points.map((p) => (
              <tr key={p.month} className="border-b border-sand-200">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">
                  {p.label}
                  {!p.complete && <span className="text-sand-800"> (so far)</span>}
                </th>
                <td className="py-2 text-right text-ink">{p.value === null ? 'No data' : formatCount(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

export interface Connected {
  website: boolean;
  email: boolean;
  blckbook: boolean;
}

const SOURCE_OF: Record<TrendMetric, keyof Connected> = {
  members: 'website',
  enquiries: 'website',
  newsletter: 'email',
  blckbook: 'blckbook',
};

/** New paying members by default; if the website isn't connected, the first measure that is. */
export function defaultTrendMetric(c: Connected): TrendMetric {
  return TREND_METRICS.find((m) => c[SOURCE_OF[m.key]])?.key ?? 'members';
}

export function TrendCard({ connected }: { connected: Connected | undefined }) {
  const [chosen, setChosen] = useState<TrendMetric | null>(null);
  const metric = chosen ?? (connected ? defaultTrendMetric(connected) : null);
  const q = useMarketing<TrendResponse>(metric ? `trend?metric=${metric}` : null);
  const meta = TREND_METRICS.find((m) => m.key === (metric ?? 'members'))!;
  const fellBack = !chosen && metric !== null && metric !== 'members';

  return (
    <Card title="Sign-ups over time" action={<MetricSelect value={metric ?? 'members'} onChange={setChosen} />}>
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        {meta.label} each month ({meta.source}).{' '}
        {q.data?.connected && q.data.points.length > 7
          ? `Since ${q.data.points[0].label}, plus this month so far.`
          : 'The last six full months, plus this month so far.'}
        {fellBack && ' New paying members will show here first once the website is connected.'}
      </p>
      {q.error ? (
        <ErrorState what={`${meta.label.toLowerCase()} by month`} detail={q.error} onRetry={q.retry} />
      ) : q.loading || !q.data ? (
        <LoadingState label="the chart" height={330} />
      ) : !q.data.connected ? (
        <DataState kind="not_connected" title={`${meta.source} isn't connected yet`}>
          {q.data.reason} Monthly figures will appear here once it is.
        </DataState>
      ) : (
        <Chart data={q.data} />
      )}
    </Card>
  );
}
