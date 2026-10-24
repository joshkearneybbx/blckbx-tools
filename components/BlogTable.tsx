'use client';

import { useMemo, useState } from 'react';
import { formatDateLondon, formatNumber, formatPct } from '@/lib/dateRange';

export interface BlogRowData {
  title: string;
  path: string;
  publishedAt: string | null;
  organicClicks: number | null;
  impressions: number | null;
  ctr: number | null;
  position: number | null;
  pageviews: number | null;
  readers: number | null;
  avgTimeOnPageSeconds: number | null;
  signupsFromReaders: number | null;
  readerToSignupRate: number | null;
  lastChange?: { summary: string; result: string | null } | null;
}

type SortKey = 'title' | 'organicClicks' | 'impressions' | 'ctr' | 'position' | 'pageviews' | 'readers' | 'readerToSignupRate';

const COLUMNS: [SortKey, string][] = [
  ['title', 'Post'],
  ['organicClicks', 'Organic clicks'],
  ['impressions', 'Impressions'],
  ['ctr', 'CTR'],
  ['position', 'Position'],
  ['pageviews', 'Pageviews'],
  ['readers', 'Readers'],
  ['readerToSignupRate', 'Reader→signup'],
];

export function BlogTable({ rows, unmatched }: { rows: BlogRowData[]; unmatched: { path: string; sources: string[] }[] }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'organicClicks', dir: 'desc' });
  const [showFlagged, setShowFlagged] = useState(false);
  const [published90d, setPublished90d] = useState(false);
  // Set when the filter is toggled on (event handlers may read the clock).
  const [cutoff, setCutoff] = useState('');

  const flaggedPaths = useMemo(() => {
    const withClicks = rows.filter((r) => r.organicClicks != null);
    if (withClicks.length < 4) return new Set<string>();
    const clickVals = withClicks.map((r) => r.organicClicks!).sort((a, b) => a - b);
    const clickQ3 = clickVals[Math.floor(clickVals.length * 0.75)];
    const withRate = rows.filter((r) => r.readerToSignupRate != null);
    const rateVals = withRate.map((r) => r.readerToSignupRate!).sort((a, b) => a - b);
    const rateQ1 = rateVals[Math.floor(rateVals.length * 0.25)];
    return new Set(
      rows
        .filter(
          (r) =>
            r.organicClicks != null &&
            r.readerToSignupRate != null &&
            r.organicClicks >= clickQ3 &&
            r.readerToSignupRate <= rateQ1
        )
        .map((r) => r.path)
    );
  }, [rows]);

  const visible = useMemo(() => {
    let out = rows;
    if (showFlagged) out = out.filter((r) => flaggedPaths.has(r.path));
    if (published90d) out = out.filter((r) => r.publishedAt && r.publishedAt >= cutoff);
    return [...out].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      const cmp =
        typeof av === 'string' || typeof bv === 'string'
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : (av ?? -Infinity) - (bv ?? -Infinity);
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [rows, sort, showFlagged, published90d, flaggedPaths, cutoff]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));

  const num = (v: number | null, fmt: (n: number) => string) => (v == null ? <span className="text-zinc-300">n/a</span> : fmt(v));

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={published90d}
            onChange={(e) => {
              setPublished90d(e.target.checked);
              if (e.target.checked) {
                setCutoff(new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10));
              }
            }}
          />
          Published in the last 90 days
        </label>
        <label className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
          <input type="checkbox" checked={showFlagged} onChange={(e) => setShowFlagged(e.target.checked)} />
          Ranking but not converting ({flaggedPaths.size})
        </label>
      </div>
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-zinc-400">
              {COLUMNS.map(([key, label]) => (
                <th key={key} className={`pb-1 font-medium ${key === 'title' ? '' : 'text-right'}`}>
                  <button type="button" onClick={() => toggleSort(key)} className="hover:text-zinc-600 dark:hover:text-zinc-200">
                    {label}
                    {sort.key === key ? (sort.dir === 'desc' ? ' ↓' : ' ↑') : ''}
                  </button>
                </th>
              ))}
              <th className="pb-1 text-right font-medium">Time on page</th>
              <th className="pb-1 text-right font-medium">Signups</th>
              <th className="pb-1 font-medium">Last change</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.path} className={`border-t border-zinc-100 dark:border-zinc-800 ${flaggedPaths.has(r.path) ? 'bg-amber-50/70 dark:bg-amber-950/40' : ''}`}>
                <td className="max-w-[260px] py-1.5">
                  <p className="truncate font-medium text-zinc-800 dark:text-zinc-200">{r.title}</p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {r.path}
                    {r.publishedAt && <span className="ml-1">· {formatDateLondon(r.publishedAt, { year: 'numeric' })}</span>}
                  </p>
                </td>
                <td className="py-1.5 text-right tabular-nums">{num(r.organicClicks, formatNumber)}</td>
                <td className="py-1.5 text-right tabular-nums">{num(r.impressions, formatNumber)}</td>
                <td className="py-1.5 text-right tabular-nums">{num(r.ctr, (v) => formatPct(v, 1))}</td>
                <td className="py-1.5 text-right tabular-nums">{num(r.position, (v) => v.toFixed(1))}</td>
                <td className="py-1.5 text-right tabular-nums">{num(r.pageviews, formatNumber)}</td>
                <td className="py-1.5 text-right tabular-nums">{num(r.readers, formatNumber)}</td>
                <td className="py-1.5 text-right tabular-nums">{num(r.readerToSignupRate, (v) => formatPct(v, 1))}</td>
                <td className="py-1.5 text-right tabular-nums">
                  {r.avgTimeOnPageSeconds == null ? (
                    <span className="text-zinc-300">n/a</span>
                  ) : (
                    `${Math.round(r.avgTimeOnPageSeconds)}s`
                  )}
                </td>
                <td className="py-1.5 text-right tabular-nums">{num(r.signupsFromReaders, formatNumber)}</td>
                <td className="max-w-[160px] truncate py-1.5 text-[11px] text-zinc-500">
                  {r.lastChange ? `${r.lastChange.summary}${r.lastChange.result ? ` (${r.lastChange.result})` : ''}` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {unmatched.length > 0 && (
        <details className="mt-2 text-xs text-zinc-500">
          <summary>
            {unmatched.length} path{unmatched.length === 1 ? '' : 's'} missing from at least one source
          </summary>
          <ul className="mt-1 max-h-40 overflow-auto pl-4">
            {unmatched.map((u) => (
              <li key={u.path}>
                {u.path} <span className="text-zinc-400">(found in: {u.sources.join(', ')})</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
