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
    <section className={`surface p-5 ${className}`}>
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="heading-2">{title}</h2>
          <p className="pre-heading-sm mt-1">{source}</p>
        </div>
        {controls}
      </header>
      {note && <p className="mb-3 text-sm text-[#696969]">{note}</p>}
      {error ? (
        <div
          role="alert"
          className="border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]"
        >
          <p className="font-medium">{source} could not be loaded.</p>
          <p className="mt-1 text-xs opacity-80">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="btn-compact mt-3"
            >
              Retry <span aria-hidden>→</span>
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
          className={`h-4 bg-[#e7e5e4] ${i === rows - 1 ? 'w-2/3' : 'w-full'}`}
        />
      ))}
    </div>
  );
}
