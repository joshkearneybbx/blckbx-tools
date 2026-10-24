'use client';

import { Fragment, useMemo, useState } from 'react';
import { usePanel } from '@/components/usePanel';
import { Panel } from '@/components/Panel';
import { formatDateLondon, formatPct } from '@/lib/dateRange';

interface ChangeRow {
  id: string;
  shippedAt: string;
  pagePath: string;
  changeType: string;
  summary: string;
  before: string | null;
  after: string | null;
  hypothesis: string | null;
  targetMetric: string;
  commitSha: string | null;
  prUrl: string | null;
  source: string;
  opportunityId: string | null;
}

interface Impact {
  verdict: string;
  changePct: number | null;
  partial: boolean;
  targetMetric: string;
  before: Record<string, number>;
  after: Record<string, number>;
  series: { date: string; value: number }[] | null;
  shipDate: string;
  overlapping: boolean;
  overlapNote: string | null;
  disclaimer: string;
}

const VERDICT_COLORS: Record<string, string> = {
  Improved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  'No clear change': 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  Worse: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  Measuring: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Partial: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  'Not enough data': 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800',
};

function MiniChart({ series, shipDate }: { series: { date: string; value: number }[]; shipDate: string }) {
  if (series.length < 2) return <p className="text-xs text-zinc-400">Not enough daily data for a chart.</p>;
  const w = 320;
  const h = 80;
  const values = series.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => (i / (series.length - 1)) * w;
  const y = (v: number) => h - ((v - min) / span) * (h - 8) - 4;
  const d = series.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const shipIdx = series.findIndex((p) => p.date >= shipDate);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-md" role="img" aria-label={`Target metric over time, change shipped ${shipDate}`}>
      <path d={d} fill="none" stroke="#4f46e5" strokeWidth="1.5" />
      {shipIdx >= 0 && (
        <g>
          <line x1={x(shipIdx)} y1={0} x2={x(shipIdx)} y2={h} stroke="#f59e0b" strokeDasharray="3 3" />
          <text x={x(shipIdx) + 3} y={10} fontSize="8" fill="#b45309">
            shipped
          </text>
        </g>
      )}
    </svg>
  );
}

export default function ChangesPage() {
  const { data, error, loading, retry } = usePanel<{
    changes: ChangeRow[];
    impacts?: Record<string, Impact>;
    dbAvailable: boolean;
  }>('/api/seo-changes?impact=1&limit=100', 28, null);

  const [typeFilter, setTypeFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [pageFilter, setPageFilter] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = data?.changes ?? [];
  const impacts = data?.impacts ?? {};

  const verdictOf = (id: string) => impacts[id]?.verdict ?? 'Measuring';

  const filtered = useMemo(
    () =>
      rows.filter(
        (c) =>
          (!typeFilter || c.changeType === typeFilter) &&
          (!resultFilter || verdictOf(c.id) === resultFilter) &&
          (!pageFilter || c.pagePath.includes(pageFilter))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, typeFilter, resultFilter, pageFilter, impacts]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { Improved: 0, 'No clear change': 0, Worse: 0 };
    for (const row of rows) {
      const v = verdictOf(row.id);
      if (v in c) c[v]++;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, impacts]);

  const byType = useMemo(() => {
    const map = new Map<string, { total: number; improved: number }>();
    for (const row of rows) {
      const t = row.changeType;
      const entry = map.get(t) ?? { total: 0, improved: 0 };
      entry.total++;
      if (verdictOf(row.id) === 'Improved') entry.improved++;
      map.set(t, entry);
    }
    return [...map.entries()].sort((a, b) => b[1].improved - a[1].improved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, impacts]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">SEO change log</h1>
        <p className="text-sm text-zinc-500">
          Every SEO and CRO change, and whether it worked. Impact is a 28-day before/after comparison — not a
          controlled test.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Changes logged</p>
          <p className="text-xl font-semibold tabular-nums">{rows.length}</p>
        </div>
        {(['Improved', 'No clear change', 'Worse'] as const).map((label) => (
          <div key={label} className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
            <p className="text-xl font-semibold tabular-nums">{counts[label]}</p>
          </div>
        ))}
      </div>

      <Panel title="Changes" source="Dashboard" loading={loading} error={error} onRetry={retry}>
        {data && !data.dbAvailable && (
          <p className="mb-2 rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            No database configured (<code>DATABASE_URL</code>), so the change log is empty. Log changes with{' '}
            <code>POST /api/seo-changes</code> once it&apos;s set up.
          </p>
        )}
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          <select
            aria-label="Change type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="">Type: all</option>
            {[...new Set(rows.map((r) => r.changeType))].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            aria-label="Result"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="">Result: all</option>
            {['Improved', 'No clear change', 'Worse', 'Measuring', 'Not enough data'].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            aria-label="Page filter"
            placeholder="Filter by page…"
            value={pageFilter}
            onChange={(e) => setPageFilter(e.target.value)}
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>

        {filtered.length === 0 && !loading ? (
          <p className="text-sm text-zinc-500">No changes match these filters.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-zinc-400">
                <th className="pb-1 font-medium">Date</th>
                <th className="pb-1 font-medium">Page</th>
                <th className="pb-1 font-medium">Type</th>
                <th className="pb-1 font-medium">Summary</th>
                <th className="pb-1 font-medium">Target</th>
                <th className="pb-1 font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const impact = impacts[c.id];
                const open = openId === c.id;
                return (
                  <Fragment key={c.id}>
                    <tr
                      className="cursor-pointer border-t border-zinc-100 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                      onClick={() => setOpenId(open ? null : c.id)}
                    >
                      <td className="py-1.5 whitespace-nowrap">{formatDateLondon(c.shippedAt, { year: 'numeric' })}</td>
                      <td className="max-w-[160px] truncate py-1.5">{c.pagePath}</td>
                      <td className="py-1.5">{c.changeType}</td>
                      <td className="max-w-[260px] truncate py-1.5">{c.summary}</td>
                      <td className="py-1.5">{c.targetMetric}</td>
                      <td className="py-1.5">
                        <span className={`rounded px-1.5 py-0.5 text-xs ${VERDICT_COLORS[verdictOf(c.id)] ?? ''}`}>
                          {verdictOf(c.id)}
                          {impact?.partial && impact.verdict !== 'Measuring' ? ' (partial)' : ''}
                        </span>
                      </td>
                    </tr>
                    {open && (
                      <tr className="border-t border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/30">
                        <td colSpan={6} className="px-2 py-3">
                          <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-2 text-sm">
                              <div>
                                <p className="text-xs uppercase tracking-wide text-zinc-400">Before</p>
                                <p className="whitespace-pre-wrap rounded bg-white p-2 text-xs dark:bg-zinc-900">
                                  {c.before ?? '—'}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs uppercase tracking-wide text-zinc-400">After</p>
                                <p className="whitespace-pre-wrap rounded bg-white p-2 text-xs dark:bg-zinc-900">
                                  {c.after ?? '—'}
                                </p>
                              </div>
                              {c.hypothesis && (
                                <div>
                                  <p className="text-xs uppercase tracking-wide text-zinc-400">Hypothesis</p>
                                  <p className="text-xs">{c.hypothesis}</p>
                                </div>
                              )}
                              <div className="flex gap-3 text-xs">
                                {c.commitSha && <span className="text-zinc-500">commit {c.commitSha.slice(0, 8)}</span>}
                                {c.prUrl && (
                                  <a href={c.prUrl} className="text-indigo-600 underline underline-offset-2" target="_blank" rel="noreferrer">
                                    PR link
                                  </a>
                                )}
                                <span className="text-zinc-400">source: {c.source}</span>
                              </div>
                            </div>
                            <div>
                              {impact && (
                                <>
                                  <p className="text-xs uppercase tracking-wide text-zinc-400">
                                    {impact.targetMetric} around the ship date
                                  </p>
                                  {impact.series && <MiniChart series={impact.series} shipDate={impact.shipDate} />}
                                  <p className="mt-1 text-xs tabular-nums text-zinc-500">
                                    before → after:{' '}
                                    {impact.targetMetric === 'conversion_rate'
                                      ? `${formatPct(impact.before.conversionRate ?? 0, 1)} → ${formatPct(impact.after.conversionRate ?? 0, 1)}`
                                      : `${(impact.before[impact.targetMetric as keyof typeof impact.before] ?? 0).toLocaleString('en-GB')} → ${(impact.after[impact.targetMetric as keyof typeof impact.after] ?? 0).toLocaleString('en-GB')}`}
                                    {impact.changePct != null && (
                                      <span className="ml-1">({formatPct(impact.changePct, 1)})</span>
                                    )}
                                  </p>
                                  {impact.overlapNote && (
                                    <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                      {impact.overlapNote}
                                    </p>
                                  )}
                                  <p className="mt-1 text-[11px] text-zinc-400">{impact.disclaimer}</p>
                                </>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel title="Which change types work best" source="Dashboard" loading={loading} error={undefined}>
        <ul className="space-y-1 text-sm">
          {byType.map(([type, v]) => (
            <li key={type} className="flex justify-between">
              <span className="capitalize">{type.replace('_', ' ')}</span>
              <span className="tabular-nums text-zinc-500">
                {v.improved} improved / {v.total} total
              </span>
            </li>
          ))}
          {byType.length === 0 && <li className="text-zinc-400">No changes logged yet.</li>}
        </ul>
      </Panel>
    </div>
  );
}
