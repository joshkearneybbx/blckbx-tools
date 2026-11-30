'use client';

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Mail } from 'lucide-react';
import { formatCount } from '@/lib/marketing/compare';
import type { DailyPoint } from '@/lib/marketing/daily';
import { useEmailSends } from './hooks';

const INK = '#1d1c1b';
const SAND_200 = '#dbd7cf';
const SAND_300 = '#c6c2b8';
const SAND_700 = '#756f65';

interface Row {
  date: string;
  short: string;
  value: number | null;
  complete: boolean;
  /** Subjects of real Brevo emails sent that day. */
  emails?: string[];
}

function ChartTooltip({ active, payload, unit }: { active?: boolean; payload?: { payload: Row }[]; unit: string }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="rounded-lg border border-sand-300 bg-white px-3 py-2 text-[13px] leading-[18px] text-ink shadow-sm">
      <p className="font-semibold">
        {p.short}
        {!p.complete && ' (today, so far)'}
      </p>
      <p>{p.value === null ? 'No data' : `${formatCount(p.value)} ${unit}`}</p>
      {p.emails?.map((e) => (
        <p key={e} className="mt-1 flex max-w-[240px] gap-1.5 text-sand-800">
          <Mail aria-hidden size={13} className="mt-0.5 shrink-0" />
          Email sent: {e}
        </p>
      ))}
    </div>
  );
}

/** Hollow dot for today, which is still running. */
function Dot(props: { cx?: number; cy?: number; payload?: Row }) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload || payload.value === null) return null;
  return payload.complete ? (
    <circle cx={cx} cy={cy} r={2.5} fill={SAND_700} />
  ) : (
    <circle cx={cx} cy={cy} r={4} fill="#fff" stroke={SAND_700} strokeWidth={1.5} strokeDasharray="2 2" />
  );
}

/**
 * One measure per day across the selected period, as a line. Days before
 * tracking began are gaps, never zeros. Exact values are in the table below.
 */
export function DailyChart<K extends string>({
  points,
  metric,
  label,
  unit,
  emails = true,
}: {
  points: DailyPoint<K>[];
  metric: K;
  label: string;
  unit: string;
  /** Mark the days a Brevo email went out (default on). */
  emails?: boolean;
}) {
  const sends = useEmailSends();
  const byDay = new Map(emails ? sends.map((s) => [s.date, s.subjects]) : []);
  const rows: Row[] = points.map((p) => ({ date: p.date, short: p.short, value: p.values[metric], complete: p.complete, emails: byDay.get(p.date) }));
  const sendRows = rows.filter((r) => r.emails);
  const known = rows.filter((r) => r.value !== null);
  if (!known.length) return <p className="text-[14px] text-sand-800">No data for these days.</p>;
  if (known.length === 1) {
    const only = known[0];
    return (
      <p className="rounded-lg bg-sand-100 p-4 text-[14px] leading-[21px] text-grey-800">
        Only one day so far: <span className="font-semibold text-ink">{formatCount(only.value)} {unit}</span> on {only.short}
        {!only.complete && ' (still running)'}. The chart fills in from the next day.
      </p>
    );
  }

  const complete = known.filter((r) => r.complete);
  const busiest = complete.reduce<Row | null>((best, r) => (best === null || (r.value ?? 0) > (best.value ?? 0) ? r : best), null);
  const total = rows.length;

  return (
    <>
      {busiest && (busiest.value ?? 0) > 0 && (
        <p className="mb-3 text-[14px] leading-5 text-grey-800">
          Busiest day: <span className="font-semibold text-ink">{busiest.short}</span>, with {formatCount(busiest.value)} {unit}.
        </p>
      )}
      <div
        role="img"
        aria-label={`Line chart of ${label.toLowerCase()} each day, ${rows[0].short} to ${rows[total - 1].short}. Exact figures are in the table below.`}
        className="h-[240px] w-full"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: sendRows.length ? 20 : 12, right: 12, left: -8, bottom: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={SAND_200} />
            <XAxis
              dataKey="short"
              tickLine={false}
              axisLine={{ stroke: SAND_300 }}
              tick={{ fill: SAND_700, fontSize: 12 }}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} tick={{ fill: SAND_700, fontSize: 12 }} domain={[0, 'auto']} />
            {sendRows.map((r) => (
              <ReferenceLine
                key={r.date}
                x={r.short}
                stroke={SAND_700}
                strokeDasharray="3 3"
                label={{ value: '✉', position: 'top', fill: SAND_700, fontSize: 12 }}
              />
            ))}
            <Tooltip cursor={{ stroke: SAND_300 }} content={<ChartTooltip unit={unit} />} />
            <Line
              type="linear"
              dataKey="value"
              name={label}
              stroke={INK}
              strokeWidth={1.75}
              connectNulls={false}
              dot={<Dot />}
              activeDot={{ r: 5, fill: INK }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {sendRows.length > 0 && (
        <p className="mt-2 flex items-start gap-2 text-[13px] leading-[18px] text-sand-800">
          <span aria-hidden className="mt-[7px] inline-block w-4 shrink-0 border-t border-dashed border-sand-700" />
          <span>
            Dashed lines (✉) mark the {sendRows.length === 1 ? 'day' : 'days'} a Brevo email went out:{' '}
            {sendRows.map((r) => r.short).join(', ')}. Hover a line to see which email.
          </span>
        </p>
      )}
      <details className="mt-2 text-[14px]">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-ink underline decoration-sand-400 underline-offset-4">
          Show as a table
        </summary>
        <div className="max-h-[320px] overflow-y-auto" tabIndex={0} aria-label={`${label} by day`}>
          <table className="w-full text-[14px] leading-5">
            <caption className="sr-only">{label} by day</caption>
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Day
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  {label}
                </th>
                {sendRows.length > 0 && (
                  <th scope="col" className="py-2 pl-3 text-left font-semibold">
                    Email sent
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="figures">
              {rows.map((r) => (
                <tr key={r.date} className="border-b border-sand-200">
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal text-ink">
                    {r.short}
                    {!r.complete && <span className="text-sand-800"> (today, so far)</span>}
                  </th>
                  <td className="py-1.5 text-right text-ink">{r.value === null ? 'No data' : formatCount(r.value)}</td>
                  {sendRows.length > 0 && <td className="py-1.5 pl-3 text-[13px] text-grey-800">{r.emails?.join('; ') ?? ''}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
