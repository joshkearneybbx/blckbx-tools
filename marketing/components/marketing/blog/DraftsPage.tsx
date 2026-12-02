'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useJson } from '../hooks';
import { Card, DataState, ErrorState, LoadingState } from '../ui';
import { DraftStatus, runHref, runTitle, runWhen, type RunStatus, type RunSummary } from './shared';

const BLOG_SKILLS = ['blog-draft', 'blog-ideas'];

const FILTERS: { key: 'all' | 'blog-draft' | 'blog-ideas'; label: string }[] = [
  { key: 'all', label: 'Everything' },
  { key: 'blog-draft', label: 'Drafts' },
  { key: 'blog-ideas', label: 'Idea searches' },
];

const ACTION: Record<RunStatus, string> = {
  running: 'Watch it',
  completed: 'Open',
  failed: 'See what happened',
  stopped: 'Open',
  interrupted: 'Open',
};

export function DraftsPage() {
  const q = useJson<{ runs: RunSummary[] }>('/api/skills/runs');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all');
  const runs = (q.data?.runs ?? []).filter((r) => BLOG_SKILLS.includes(r.skillId) && (filter === 'all' || r.skillId === filter));

  return (
    <Card title="Drafts">
      <p className="-mt-2 mb-4 text-[14px] leading-[21px] text-grey-800">
        Everything the writer has produced, newest first. Open one to read it, ask for changes or carry on where it stopped.
      </p>
      <div role="group" aria-label="Show" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`min-h-10 rounded-full border px-3.5 text-[13px] font-medium ${
              filter === f.key ? 'border-ink bg-ink text-sand-50' : 'border-sand-300 bg-white text-ink hover:border-sand-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {q.error ? (
        <ErrorState what="your drafts" detail={q.error} onRetry={q.retry} />
      ) : q.loading && !q.data ? (
        <LoadingState label="drafts" rows={5} />
      ) : !runs.length ? (
        <DataState kind="empty" title="Nothing here yet">
          <Link href="/blog" className="underline underline-offset-4">
            Write a draft
          </Link>{' '}
          or{' '}
          <Link href="/blog/ideas" className="underline underline-offset-4">
            find ideas
          </Link>{' '}
          to get started.
        </DataState>
      ) : (
        <ul className="divide-y divide-sand-200 border-y border-sand-200">
          {runs.map((r) => (
            <li key={r.id} className="grid grid-cols-1 gap-x-6 gap-y-2 py-4 @min-[640px]:grid-cols-[minmax(0,1fr)_auto_auto] @min-[640px]:items-center">
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-ink [overflow-wrap:anywhere]">{runTitle(r)}</p>
                <p className="mt-0.5 text-[13px] text-sand-800">
                  {r.skillId === 'blog-ideas' ? 'Idea search' : 'Draft'} · {r.status === 'running' ? 'started' : 'last updated'} {runWhen(r)}
                  {r.requestedBy && r.requestedBy !== 'anonymous' && ` · ${r.requestedBy}`}
                </p>
                {r.status === 'interrupted' && (
                  <p className="mt-1 text-[13px] text-sand-800">The dashboard restarted while this was being written. Open it to continue.</p>
                )}
              </div>
              <DraftStatus status={r.status} />
              <Link
                href={runHref(r.id)}
                className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline decoration-sand-400 underline-offset-4"
              >
                {ACTION[r.status]}
                <span className="sr-only">: {runTitle(r)}</span>
                <ArrowRight aria-hidden size={15} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[13px] text-sand-800">Shows the 25 most recent runs.</p>
    </Card>
  );
}
