'use client';

import { formatNumber, formatPct, pctChange } from '@/lib/dateRange';
import type { Channel } from '@/lib/types';

interface ChannelRowData {
  channel: Channel;
  pageviews: number;
  previousPageviews: number;
}

interface ChannelMixProps {
  rows: ChannelRowData[];
  selected: Channel | null;
  onSelect: (channel: Channel | null) => void;
}

export function ChannelMix({ rows, selected, onSelect }: ChannelMixProps) {
  const total = rows.reduce((s, r) => s + r.pageviews, 0) || 1;
  const sorted = [...rows].sort((a, b) => b.pageviews - a.pageviews);
  return (
    <div>
      <ul className="space-y-1">
        {sorted.map((r) => {
          const active = selected === r.channel;
          const change = pctChange(r.pageviews, r.previousPageviews);
          return (
            <li key={r.channel}>
              <button
                type="button"
                onClick={() => onSelect(active ? null : r.channel)}
                aria-pressed={active}
                className={`w-full px-2 py-2 text-left transition-colors ${
                  active ? 'bg-[#f7f5f2] outline outline-1 outline-[#171717]' : 'hover:bg-[#f7f5f2]'
                }`}
              >
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-[#171717]">{r.channel}</span>
                  <span className="tabular-nums text-[#404040]">
                    {formatNumber(r.pageviews)}
                    <span className="ml-2 text-xs text-[#696969]">{formatPct(r.pageviews / total, 0)}</span>
                    <span
                      className="ml-2 text-xs tabular-nums"
                      style={{
                        color:
                          change == null
                            ? 'var(--muted)'
                            : change >= 0
                              ? 'var(--pos)'
                              : 'var(--neg)',
                      }}
                    >
                      {change == null ? '' : `${change > 0 ? '↑' : change < 0 ? '↓' : '→'} ${formatPct(Math.abs(change), 0)}`}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full bg-[#e7e5e4]">
                  <div
                    className="h-2"
                    style={{
                      width: `${Math.max(1, (r.pageviews / total) * 100)}%`,
                      background: active ? '#171717' : '#898479',
                    }}
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-[#696969]">
        Pageview events by attributed channel; a person can appear in more than one channel. Click a channel to filter the traffic chart and blog table.
        {selected && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="link ml-2"
          >
            Clear filter
          </button>
        )}
      </p>
    </div>
  );
}
