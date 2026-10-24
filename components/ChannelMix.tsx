'use client';

import { formatNumber, formatPct, pctChange } from '@/lib/dateRange';
import type { Channel } from '@/lib/types';

interface ChannelRowData {
  channel: Channel;
  sessions: number;
  previousSessions: number;
}

interface ChannelMixProps {
  rows: ChannelRowData[];
  selected: Channel | null;
  onSelect: (channel: Channel | null) => void;
}

export function ChannelMix({ rows, selected, onSelect }: ChannelMixProps) {
  const total = rows.reduce((s, r) => s + r.sessions, 0) || 1;
  const sorted = [...rows].sort((a, b) => b.sessions - a.sessions);
  return (
    <div>
      <ul className="space-y-2">
        {sorted.map((r) => {
          const active = selected === r.channel;
          const change = pctChange(r.sessions, r.previousSessions);
          return (
            <li key={r.channel}>
              <button
                type="button"
                onClick={() => onSelect(active ? null : r.channel)}
                aria-pressed={active}
                className={`w-full rounded-lg px-2 py-1 text-left transition-colors ${
                  active
                    ? 'bg-indigo-50 ring-1 ring-indigo-300 dark:bg-indigo-950 dark:ring-indigo-700'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-zinc-800 dark:text-zinc-100">{r.channel}</span>
                  <span className="tabular-nums text-zinc-600 dark:text-zinc-300">
                    {formatNumber(r.sessions)}
                    <span className="ml-2 text-xs text-zinc-400">{formatPct(r.sessions / total, 0)}</span>
                    <span
                      className={`ml-2 text-xs tabular-nums ${
                        change == null
                          ? 'text-zinc-400'
                          : change >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {change == null ? '' : `${change > 0 ? '↑' : change < 0 ? '↓' : '→'} ${formatPct(Math.abs(change), 0)}`}
                    </span>
                  </span>
                </div>
                <div className="mt-1 h-2 w-full rounded bg-zinc-100 dark:bg-zinc-800">
                  <div
                    className={`h-2 rounded ${active ? 'bg-indigo-500' : 'bg-indigo-400/70'}`}
                    style={{ width: `${Math.max(1, (r.sessions / total) * 100)}%` }}
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-zinc-500">
        Click a channel to filter the traffic chart and blog table.
        {selected && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="ml-2 underline underline-offset-2 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Clear filter
          </button>
        )}
      </p>
    </div>
  );
}
