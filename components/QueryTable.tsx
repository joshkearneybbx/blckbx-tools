'use client';

import { useMemo, useState } from 'react';
import { formatNumber, formatPct } from '@/lib/dateRange';
import { isBrandedQuery, isStrikingDistance } from '@/lib/classify';

export interface QueryRowData {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  clicksChange: number | null;
  branded: boolean;
  strikingDistance: boolean;
}

type SortKey = 'query' | 'clicks' | 'impressions' | 'ctr' | 'position' | 'clicksChange';

interface QueryTableProps {
  rows: QueryRowData[];
  brandTerms: string[];
  lastChanges: Record<string, { summary: string; result: string | null }>;
}

export function QueryTable({ rows, brandTerms, lastChanges }: QueryTableProps) {
  const [filter, setFilter] = useState<'all' | 'branded' | 'non-branded'>('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'clicks', dir: 'desc' });

  const enriched = useMemo(
    () =>
      rows.map((r) => ({
        ...r,
        branded: r.branded ?? isBrandedQuery(r.query, brandTerms),
        strikingDistance: r.strikingDistance ?? isStrikingDistance(r.position, r.impressions),
      })),
    [rows, brandTerms]
  );

  const filtered = useMemo(
    () =>
      enriched.filter((r) =>
        filter === 'all' ? true : filter === 'branded' ? r.branded : !r.branded
      ),
    [enriched, filter]
  );

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      const cmp =
        typeof av === 'string' || typeof bv === 'string'
          ? String(av).localeCompare(String(bv))
          : (av ?? -Infinity) - (bv ?? -Infinity);
      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));

  const arrow = (key: SortKey) => (sort.key === key ? (sort.dir === 'desc' ? ' ↓' : ' ↑') : '');

  return (
    <div>
      <div className="mb-2 flex gap-1" role="group" aria-label="Query filter">
        {(['all', 'branded', 'non-branded'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
              filter === f
                ? 'bg-indigo-600 text-white'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-zinc-400">
              {(
                [
                  ['query', 'Query'],
                  ['clicks', 'Clicks'],
                  ['impressions', 'Impressions'],
                  ['ctr', 'CTR'],
                  ['position', 'Position'],
                  ['clicksChange', 'Change'],
                ] as [SortKey, string][]
              ).map(([key, label]) => (
                <th key={key} className={`pb-1 font-medium ${key === 'query' ? '' : 'text-right'}`}>
                  <button type="button" onClick={() => toggleSort(key)} className="hover:text-zinc-600 dark:hover:text-zinc-200">
                    {label}
                    {arrow(key)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, 50).map((r) => (
              <tr
                key={r.query}
                className={`border-t border-zinc-100 dark:border-zinc-800 ${
                  r.strikingDistance ? 'bg-amber-50/70 dark:bg-amber-950/40' : ''
                }`}
              >
                <td className="max-w-[240px] truncate py-1.5 text-zinc-800 dark:text-zinc-200">
                  {r.query}
                  {r.branded && (
                    <span className="ml-1 rounded bg-zinc-100 px-1 text-[10px] text-zinc-500 dark:bg-zinc-800">brand</span>
                  )}
                  {r.strikingDistance && (
                    <span className="ml-1 rounded bg-amber-200 px-1 text-[10px] text-amber-800 dark:bg-amber-900 dark:text-amber-200">
                      Striking distance
                    </span>
                  )}
                  {lastChanges[r.query] && (
                    <span className="ml-1 text-[10px] text-zinc-400">· {lastChanges[r.query].summary}</span>
                  )}
                </td>
                <td className="py-1.5 text-right tabular-nums">{formatNumber(r.clicks)}</td>
                <td className="py-1.5 text-right tabular-nums">{formatNumber(r.impressions)}</td>
                <td className="py-1.5 text-right tabular-nums">{formatPct(r.ctr, 1)}</td>
                <td className="py-1.5 text-right tabular-nums">{r.position.toFixed(1)}</td>
                <td
                  className={`py-1.5 text-right tabular-nums ${
                    r.clicksChange == null
                      ? 'text-zinc-400'
                      : r.clicksChange > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : r.clicksChange < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-zinc-400'
                  }`}
                >
                  {r.clicksChange == null
                    ? '—'
                    : `${r.clicksChange > 0 ? '+' : ''}${formatNumber(r.clicksChange)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
