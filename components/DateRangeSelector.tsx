'use client';

import { CHANNELS, type Channel } from '@/lib/types';

interface DateRangeSelectorProps {
  range: number;
  onRange: (r: number) => void;
  channel: Channel | null;
  onChannel: (c: Channel | null) => void;
}

const RANGES = [7, 28, 90];

export function DateRangeSelector({ range, onRange, channel, onChannel }: DateRangeSelectorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-lg border border-zinc-200 p-0.5 dark:border-zinc-700" role="group" aria-label="Date range">
        {RANGES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onRange(r)}
            aria-pressed={range === r}
            className={`rounded-md px-3 py-1 text-sm font-medium ${
              range === r
                ? 'bg-indigo-600 text-white'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {r} days
          </button>
        ))}
      </div>
      {channel && (
        <div className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-xs text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          <span>
            Channel: <strong>{channel as Channel}</strong>
          </span>
          <button
            type="button"
            onClick={() => onChannel(null)}
            className="ml-1 rounded px-1 font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900"
            aria-label="Clear channel filter"
          >
            ×
          </button>
        </div>
      )}
      {!channel && (
        <select
          className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
          value=""
          onChange={(e) => onChannel(e.target.value ? (e.target.value as Channel) : null)}
          aria-label="Filter by channel"
        >
          <option value="">All channels</option>
          {CHANNELS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
