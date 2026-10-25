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

const VERDICT_STYLE: Record<string, string> = {
  Improved: 'border border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]',
  'No clear change': 'border border-[#e7e5e4] bg-[#f7f5f2] text-[#696969]',
  Worse: 'border border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]',
  Measuring: 'border border-[#e7e5e4] bg-white text-[#898479]',
  Partial: 'border border-[#e7e5e4] bg-white text-[#898479]',
  'Not enough data': 'border border-[#e7e5e4] bg-white text-[#696969]',
};

function MiniChart({ series, shipDate }: { series: { date: string; value: number }[]; shipDate: string }) {
  if (series.length < 2) return <p className="text-xs text-[#696969]">Not enough daily data for a chart.</p>;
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
      <path d={d} fill="none" stroke="#171717" strokeWidth="1.5" />
      {shipIdx >= 0 && (
        <g>
          <line x1={x(shipIdx)} y1={0} x2={x(shipIdx)} y2={h} stroke="#898479" strokeDasharray="3 3" />
          <text x={x(shipIdx) + 3} y={10} fontSize="8" fill="#898479" letterSpacing="1">
            ◇ SHIPPED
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
    <div className="space-y-6">
      <div>
        <p className="pre-heading">Measurement</p>
        <h1 className="heading-1 mt-1">SEO change log</h1>
        <p className="body-copy mt-2 max-w-2xl">
          Every SEO and CRO change, and whether it worked. Impact is a 28-day before/after comparison —
          not a controlled test.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface p-4">
          <p className="pre-heading-sm">Changes logged</p>
          <p className="mt-1 text-[28px] font-semibold tabular-nums" style={{ color: 'var(--graphite)', lineHeight: 1.1 }}>
            {rows.length}
          </p>
        </div>
        {(['Improved', 'No clear change', 'Worse'] as const).map((label) => (
          <div key={label} className="surface p-4">
            <p className="pre-heading-sm">{label}</p>
            <p className="mt-1 text-[28px] font-semibold tabular-nums" style={{ color: 'var(--graphite)', lineHeight: 1.1 }}>
              {counts[label]}
            </p>
          </div>
        ))}
      </div>

      <Panel title="Changes" source="Dashboard" loading={loading} error={error} onRetry={retry}>
        {data && !data.dbAvailable && (
          <p className="wash mb-3 px-3 py-2 text-sm text-[#404040]">
            No database configured (<code className="border border-[#e7e5e4] bg-white px-1">DATABASE_URL</code>), so the
            change log is empty. Log changes with{' '}
            <code className="border border-[#e7e5e4] bg-white px-1">POST /api/seo-changes</code> once it&apos;s set up.
          </p>
        )}
        <div className="mb-4 flex flex-wrap gap-2">
          <select
            aria-label="Change type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="field"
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
            className="field"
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
            className="field"
          />
        </div>

        {filtered.length === 0 && !loading ? (
          <p className="body-copy">{rows.length === 0 ? 'No changes logged yet. Log the first one with POST /api/seo-changes.' : 'No changes match these filters.'}</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr>
                  <th className="pre-heading-sm whitespace-nowrap px-2.5 pb-1">Date</th>
                  <th className="pre-heading-sm whitespace-nowrap px-2.5 pb-1">Page</th>
                  <th className="pre-heading-sm whitespace-nowrap px-2.5 pb-1">Type</th>
                  <th className="pre-heading-sm whitespace-nowrap px-2.5 pb-1">Summary</th>
                  <th className="pre-heading-sm whitespace-nowrap px-2.5 pb-1">Target</th>
                  <th className="pre-heading-sm whitespace-nowrap px-2.5 pb-1">Result</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const impact = impacts[c.id];
                  const open = openId === c.id;
                  return (
                    <Fragment key={c.id}>
                      <tr
                        className="cursor-pointer border-t border-[#e7e5e4] hover:bg-[#f7f5f2]"
                        onClick={() => setOpenId(open ? null : c.id)}
                      >
                        <td className="whitespace-nowrap px-2.5 py-2">{formatDateLondon(c.shippedAt, { year: 'numeric' })}</td>
                        <td className="max-w-[160px] truncate px-2.5 py-2">{c.pagePath}</td>
                        <td className="whitespace-nowrap px-2.5 py-2">{c.changeType.replace('_', ' ')}</td>
                        <td className="max-w-[260px] truncate px-2.5 py-2">{c.summary}</td>
                        <td className="whitespace-nowrap px-2.5 py-2">{c.targetMetric.replace('_', ' ')}</td>
                        <td className="whitespace-nowrap px-2.5 py-2">
                          <span className={`pre-heading-sm px-2 py-1 ${VERDICT_STYLE[verdictOf(c.id)] ?? ''}`}>
                            {verdictOf(c.id)}
                            {impact?.partial && impact.verdict !== 'Measuring' ? ' (partial)' : ''}
                          </span>
                        </td>
                      </tr>
                      {open && (
                        <tr className="border-t border-[#e7e5e4]" style={{ background: 'var(--wash)' }}>
                          <td colSpan={6} className="px-3 py-4">
                            <div className="grid gap-6 md:grid-cols-2">
                              <div className="space-y-3 text-sm">
                                <div>
                                  <p className="pre-heading-sm">Before</p>
                                  <p className="mt-1 border border-[#e7e5e4] bg-white p-2 text-xs text-[#404040]">
                                    {c.before ?? '—'}
                                  </p>
                                </div>
                                <div>
                                  <p className="pre-heading-sm">After</p>
                                  <p className="mt-1 border border-[#e7e5e4] bg-white p-2 text-xs text-[#404040]">
                                    {c.after ?? '—'}
                                  </p>
                                </div>
                                {c.hypothesis && (
                                  <div>
                                    <p className="pre-heading-sm">Hypothesis</p>
                                    <p className="mt-1 text-sm text-[#404040]">{c.hypothesis}</p>
                                  </div>
                                )}
                                <div className="flex gap-4 text-xs">
                                  {c.commitSha && <span className="text-[#696969]">commit {c.commitSha.slice(0, 8)}</span>}
                                  {c.prUrl && (
                                    <a href={c.prUrl} className="link" target="_blank" rel="noreferrer">
                                      PR link
                                    </a>
                                  )}
                                  <span className="text-[#696969]">source: {c.source}</span>
                                </div>
                              </div>
                              <div>
                                {impact && (
                                  <>
                                    <p className="pre-heading-sm">
                                      {impact.targetMetric.replace('_', ' ')} around the ship date
                                    </p>
                                    {impact.series && <MiniChart series={impact.series} shipDate={impact.shipDate} />}
                                    <p className="mt-1 text-xs tabular-nums text-[#696969]">
                                      before → after:{' '}
                                      {impact.targetMetric === 'conversion_rate'
                                        ? `${formatPct(impact.before.conversionRate ?? 0, 1)} → ${formatPct(impact.after.conversionRate ?? 0, 1)}`
                                        : `${(impact.before[impact.targetMetric as keyof typeof impact.before] ?? 0).toLocaleString('en-GB')} → ${(impact.after[impact.targetMetric as keyof typeof impact.after] ?? 0).toLocaleString('en-GB')}`}
                                      {impact.changePct != null && (
                                        <span className="ml-1">({formatPct(impact.changePct, 1)})</span>
                                      )}
                                    </p>
                                    {impact.overlapNote && (
                                      <p className="mt-2 px-2 py-1 text-xs" style={{ background: 'white', color: 'var(--neg)' }}>
                                        {impact.overlapNote}
                                      </p>
                                    )}
                                    <p className="mt-2 text-[11px] text-[#696969]">{impact.disclaimer}</p>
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
          </div>
        )}
      </Panel>

      <Panel title="Which change types work best" source="Dashboard" loading={loading} error={undefined}>
        {byType.length === 0 ? (
          <p className="body-copy">No changes logged yet.</p>
        ) : (
          <ul className="diamond space-y-1">
            {byType.map(([type, v]) => (
              <li key={type} className="compact">
                <span className="capitalize">{type.replace('_', ' ')}</span>
                <span className="ml-2 text-sm tabular-nums text-[#696969]">
                  {v.improved} improved / {v.total} total
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
