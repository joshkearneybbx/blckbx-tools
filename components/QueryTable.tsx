'use client';

import { StackedTable } from './marketing/StackedTable';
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
  /** False when there is no earlier period to compare with. */
  showChange?: boolean;
}

const FILTER_LABEL = { all: 'All searches', branded: 'Searches for our name', 'non-branded': 'Other searches' } as const;

export function QueryTable({ rows, brandTerms, lastChanges, showChange = true }: QueryTableProps) {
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
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Show which searches">
        {(['all', 'branded', 'non-branded'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[14px] ${filter === f ? 'border-ink bg-ink text-sand-50' : 'border-sand-300 bg-white text-ink hover:border-sand-700'}`}
          >
            {FILTER_LABEL[f]}
          </button>
        ))}
      </div>
      <StackedTable>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr>
              {(
                [
                  ['query', 'Search'],
                  ['clicks', 'Visits'],
                  ['impressions', 'Times shown'],
                  ['ctr', 'Click rate'],
                  ['position', 'Position'],
                  ['clicksChange', 'Change in visits'],
                ] as [SortKey, string][]
              ).filter(([key]) => showChange || key !== 'clicksChange').map(([key, label]) => (
                <th
                  key={key}
                  aria-sort={sort.key === key ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}
                  className={`whitespace-nowrap px-2.5 pb-1 text-[12px] font-semibold text-sand-800 ${key === 'query' ? '' : 'text-right'}`}
                >
                  <button type="button" onClick={() => toggleSort(key)} className="min-h-11 hover:text-ink">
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
                className="border-t border-[#e7e5e4]"
                style={r.strikingDistance ? { background: 'var(--wash)' } : undefined}
              >
                <th scope="row" className="max-w-[240px] truncate px-2.5 py-1.5 text-left font-normal text-[#171717]">
                  {r.query}
                  {r.branded && (
                    <span className="ml-1.5 rounded-full bg-sand-100 px-2 py-0.5 text-[11px] text-grey-800">our name</span>
                  )}
                  {r.strikingDistance && (
                    <span className="ml-1.5 rounded-full bg-ink px-2 py-0.5 text-[11px] text-sand-50">nearly on page one</span>
                  )}
                  {lastChanges[r.query] && (
                    <span className="ml-1 text-[10px] text-[#696969]">· {lastChanges[r.query].summary}</span>
                  )}
                </th>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatNumber(r.clicks)}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatNumber(r.impressions)}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatPct(r.ctr, 1)}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{r.position.toFixed(1)}</td>
                {showChange && <td
                  className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums"
                  style={{
                    color:
                      r.clicksChange == null
                        ? 'var(--muted)'
                        : r.clicksChange > 0
                          ? 'var(--pos)'
                          : r.clicksChange < 0
                            ? 'var(--neg)'
                            : 'var(--muted)',
                  }}
                >
                  {r.clicksChange == null
                    ? '—'
                    : `${r.clicksChange > 0 ? '+' : ''}${formatNumber(r.clicksChange)}`}
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
      </StackedTable>
    </div>
  );
}
