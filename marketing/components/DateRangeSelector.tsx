'use client';

import { CHANNELS, type Channel } from '@/lib/types';

interface DateRangeSelectorProps {
  range: number;
  onRange: (r: number) => void;
  channel: Channel | null;
  onChannel: (c: Channel | null) => void;
  allowChannelFilter?: boolean;
}

const RANGES = [7, 28, 90];

export function DateRangeSelector({ range, onRange, channel, onChannel, allowChannelFilter = true }: DateRangeSelectorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1" role="group" aria-label="Date range">
        {RANGES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onRange(r)}
            aria-pressed={range === r}
            className={range === r ? 'chip chip-active' : 'chip'}
          >
            {r} days
          </button>
        ))}
      </div>
      {allowChannelFilter && channel ? (
        <div className="chip chip-active gap-2">
          <span>
            Channel: <strong>{channel}</strong>
          </span>
          <button
            type="button"
            onClick={() => onChannel(null)}
            className="ml-1 font-semibold opacity-80 hover:opacity-100"
            aria-label="Clear channel filter"
          >
            ×
          </button>
        </div>
      ) : allowChannelFilter ? (
        <select
          className="field"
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
      ) : null}
    </div>
  );
}
