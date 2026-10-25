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
      <div className="mb-3 flex gap-1.5" role="group" aria-label="Query filter">
        {(['all', 'branded', 'non-branded'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={filter === f ? 'chip chip-active' : 'chip'}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr>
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
                <th key={key} className={`pre-heading-sm whitespace-nowrap px-2.5 pb-1 ${key === 'query' ? '' : 'text-right'}`}>
                  <button type="button" onClick={() => toggleSort(key)} className="hover:opacity-70">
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
                <td className="max-w-[240px] truncate px-2.5 py-1.5 text-[#171717]">
                  {r.query}
                  {r.branded && (
                    <span className="pre-heading-sm ml-1.5 border border-[#e7e5e4] px-1 py-0.5" style={{ letterSpacing: '1px' }}>
                      brand
                    </span>
                  )}
                  {r.strikingDistance && (
                    <span
                      className="pre-heading-sm ml-1.5 px-1 py-0.5"
                      style={{ background: '#171717', color: '#fff', letterSpacing: '1px' }}
                    >
                      Striking distance
                    </span>
                  )}
                  {lastChanges[r.query] && (
                    <span className="ml-1 text-[10px] text-[#696969]">· {lastChanges[r.query].summary}</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatNumber(r.clicks)}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatNumber(r.impressions)}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{formatPct(r.ctr, 1)}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums">{r.position.toFixed(1)}</td>
                <td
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
