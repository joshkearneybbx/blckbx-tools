'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { formatDateLong } from '@/lib/marketing/compare';
import { withBase } from '@/lib/basePath';

/** A skill run as the history endpoint returns it. */
export interface RunSummary {
  id: string;
  skillId: string;
  requestedBy: string;
  status: RunStatus;
  inputs: Record<string, unknown>;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
  outputPreview: string;
}

export type RunStatus = 'running' | 'completed' | 'failed' | 'stopped' | 'interrupted';

/** Where a run is opened: the live view with progress, stop and further instructions. */
export const runHref = (id: string) => `/skills?run=${encodeURIComponent(id)}`;

// ------------------------------------------------------------------ status

const STATUS: Record<RunStatus, { label: string; className: string }> = {
  running: { label: 'Writing', className: 'bg-ink text-sand-50' },
  completed: { label: 'Ready to review', className: 'bg-[#e8f0e9] text-positive' },
  failed: { label: 'Failed', className: 'bg-[#fbf3f0] text-negative' },
  stopped: { label: 'Stopped', className: 'bg-sand-100 text-sand-800' },
  interrupted: { label: 'Interrupted', className: 'bg-sand-100 text-sand-800' },
};

/** Status in words, so it never depends on colour alone. */
export function DraftStatus({ status }: { status: RunStatus }) {
  const s = STATUS[status] ?? STATUS.stopped;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${s.className}`}>
      {status === 'running' && <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-sand-50" />}
      {s.label}
    </span>
  );
}

export function runTitle(r: RunSummary): string {
  const topic = String(r.inputs?.topic ?? r.inputs?.question ?? '').trim();
  if (r.inputs?.continuedFrom) return topic ? `${topic} (follow-up)` : 'Follow-up';
  if (r.skillId === 'blog-ideas') return topic ? `Ideas: ${topic}` : 'Blog ideas';
  // A finished draft's first heading is its real title.
  const heading = /^#\s+(.+)$/m.exec(r.outputPreview ?? '')?.[1]?.trim();
  return heading || topic || 'Untitled draft';
}

export function runWhen(r: RunSummary): string {
  return formatDateLong(r.finishedAt ?? r.startedAt);
}

// ------------------------------------------------------------------ starting

/**
 * Starts a skill run once and opens it. The button stays disabled while the
 * request is in flight, so a double click can't start two jobs.
 */
export function useStartRun() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (skillId: string, inputs: Record<string, unknown>, requestedBy: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase('/api/skills/runs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skillId, inputs, requestedBy: requestedBy.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        setError(
          res.status === 429
            ? `${json.error ?? 'You have reached the limit for now.'} Wait for a running draft to finish, or try again tomorrow.`
            : json.error ?? "The writer couldn't start. Try again in a moment."
        );
        setBusy(false);
        return;
      }
      router.push(runHref(json.id));
    } catch {
      setError("Couldn't reach the dashboard. Check your connection and try again.");
      setBusy(false);
    }
  };

  return { start, busy, error };
}

// ------------------------------------------------------------------ your name

const NAME_KEY = 'blckbx_blog_writer_name';
const noSubscription = () => () => {};
const readName = () => {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
};

/** 'Your name' for the draft history, remembered on this browser. */
export function useRememberedName(): [string, (v: string) => void] {
  const saved = useSyncExternalStore(noSubscription, readName, () => '');
  const [typed, setTyped] = useState<string | null>(null);
  const set = (v: string) => {
    setTyped(v);
    try {
      window.localStorage.setItem(NAME_KEY, v.slice(0, 60));
    } catch {
      /* private mode: just not remembered */
    }
  };
  return [typed ?? saved, set];
}

// ------------------------------------------------------------------ form bits

export function Field({
  id,
  label,
  hint,
  optional,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-[14px] font-semibold text-ink">
        {label} {optional && <span className="font-normal text-sand-800">(optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-[13px] leading-[18px] text-sand-800">
          {hint}
        </p>
      )}
      <div className="mt-2">{children}</div>
    </div>
  );
}

export const inputClass =
  'h-11 w-full rounded-lg border border-sand-300 bg-white px-3 text-[14px] text-ink placeholder:text-sand-600 hover:border-sand-700';

export function CheckboxRow({
  id,
  checked,
  onChange,
  disabled,
  label,
  hint,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
  hint: ReactNode;
}) {
  return (
    // Only the box looks unavailable; the explanation stays at full contrast.
    <div className="flex gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 h-5 w-5 shrink-0 accent-ink disabled:cursor-not-allowed disabled:opacity-50"
      />
      <div>
        <label htmlFor={id} className="text-[14px] font-semibold text-ink">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-[13px] leading-[18px] text-sand-800">
          {hint}
        </p>
      </div>
    </div>
  );
}

export function PrimaryButton({ busy, disabled, children, busyText }: { busy: boolean; disabled?: boolean; children: ReactNode; busyText: string }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? busyText : children}
      {!busy && <ArrowRight aria-hidden size={16} />}
    </button>
  );
}

export function RecentRuns({ runs, empty, allHref }: { runs: RunSummary[]; empty: string; allHref?: string }) {
  if (!runs.length) return <p className="text-[14px] text-sand-800">{empty}</p>;
  return (
    <>
      <ul className="divide-y divide-sand-200 border-y border-sand-200">
        {runs.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
            <div className="min-w-0">
              <Link href={runHref(r.id)} className="text-[14px] font-medium text-ink underline decoration-sand-300 underline-offset-2 hover:decoration-ink [overflow-wrap:anywhere]">
                {runTitle(r)}
              </Link>
              <p className="text-[13px] text-sand-800">
                {runWhen(r)}
                {r.requestedBy && r.requestedBy !== 'anonymous' && ` · ${r.requestedBy}`}
              </p>
            </div>
            <DraftStatus status={r.status} />
          </li>
        ))}
      </ul>
      {allHref && (
        <Link
          href={allHref}
          className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline decoration-sand-400 underline-offset-4"
        >
          See all drafts
          <ArrowRight aria-hidden size={15} />
        </Link>
      )}
    </>
  );
}
