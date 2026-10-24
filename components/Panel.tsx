'use client';

import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  source: string;
  note?: string;
  loading?: boolean;
  error?: string | undefined;
  onRetry?: () => void;
  children: ReactNode;
  /** Extra controls rendered next to the title */
  controls?: ReactNode;
  className?: string;
}

export function Panel({
  title,
  source,
  note,
  loading,
  error,
  onRetry,
  children,
  controls,
  className = '',
}: PanelProps) {
  return (
    <section
      className={`rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${className}`}
    >
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
          <span className="text-[10px] uppercase tracking-wide text-zinc-400">{source}</span>
        </div>
        {controls}
      </header>
      {note && <p className="mb-2 text-xs text-zinc-500">{note}</p>}
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          <p className="font-medium">{source} could not be loaded.</p>
          <p className="mt-1 text-xs opacity-80">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 rounded-md border border-red-300 px-3 py-1 text-xs font-medium hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : loading ? (
        <Skeleton />
      ) : (
        children
      )}
    </section>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`h-4 rounded bg-zinc-100 dark:bg-zinc-800 ${i === rows - 1 ? 'w-2/3' : 'w-full'}`}
        />
      ))}
    </div>
  );
}
