'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Copy, Download, Info, Loader2, Square } from 'lucide-react';
import { MarkdownView } from '@/components/MarkdownView';
import { SendToWebsite } from '@/components/marketing/blog/SendToWebsite';
import { CopyForWebsite } from '@/components/marketing/blog/CopyForWebsite';
import { CoverPhoto } from '@/components/marketing/blog/CoverPhoto';
import { PageTitle } from '@/components/marketing/SectionTabs';
import { Card } from '@/components/marketing/ui';
import { DraftStatus, inputClass, type RunStatus } from '@/components/marketing/blog/shared';
import { friendlyNote, runHeading, summariseSteps, timeAgo } from '@/components/marketing/blog/runLabels';
import { formatDateLong } from '@/lib/marketing/compare';
import { skills, skillLimits, skillModel, type SkillConfig } from '@/skills.config';
import { withBase } from '@/lib/basePath';

interface RunEvent {
  type: 'text_delta' | 'message' | 'tool_start' | 'tool_end' | 'note' | 'status';
  text?: string;
  toolName?: string;
  args?: unknown;
  isError?: boolean;
  durationMs?: number;
  output?: string;
  status?: string;
  error?: string;
}

interface RunSummary {
  id: string;
  skillId: string;
  requestedBy: string;
  status: RunStatus;
  inputs: Record<string, unknown>;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
  stats: { tokens: number; cost: number } | null;
  outputPreview: string;
}

interface ToolEntry {
  name: string;
  args: unknown;
  isError: boolean;
  durationMs?: number;
  output?: string;
}

const helperName = (id: string) => skills.find((s) => s.id === id)?.name ?? 'AI helper';

const linkClass =
  'inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline decoration-sand-400 underline-offset-4 hover:decoration-ink';
const secondaryButton =
  'inline-flex h-11 items-center gap-2 rounded-lg border border-sand-300 bg-white px-4 text-[14px] font-medium text-ink hover:border-sand-700';
const primaryButton =
  'inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50 disabled:cursor-not-allowed disabled:opacity-60';

/** Costs and other machine detail, out of the way unless someone wants them. */
function TechnicalDetails({ children }: { children: ReactNode }) {
  return (
    <details className="group rounded-lg border border-sand-300 bg-white text-[13px] text-grey-800">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 font-medium text-ink">
        <Info aria-hidden size={16} strokeWidth={1.75} />
        Technical details
      </summary>
      <div className="border-t border-sand-300 px-4 pb-4 pt-3">{children}</div>
    </details>
  );
}

// ------------------------------------------------------------------ list

export default function SkillsPage() {
  const [history, setHistory] = useState<RunSummary[]>([]);
  const [runId, setRunId] = useState<string | null>(null);

  // The open run is part of the page's identity: keep the URL in sync so
  // refresh, share and the browser Back button all land in the right place.
  useEffect(() => {
    const t = setTimeout(() => {
      const fromUrl = new URLSearchParams(window.location.search).get('run');
      if (fromUrl) setRunId(fromUrl);
    }, 0);
    const onPop = () => setRunId(new URLSearchParams(window.location.search).get('run'));
    window.addEventListener('popstate', onPop);
    return () => {
      clearTimeout(t);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  const openRun = (id: string) => {
    window.history.pushState(null, '', `?run=${id}`);
    setRunId(id);
  };
  const closeRun = () => {
    window.history.pushState(null, '', withBase('/skills'));
    setRunId(null);
  };

  useEffect(() => {
    fetch(withBase('/api/skills/runs'))
      .then((r) => r.json())
      .then((d) => setHistory(d.runs ?? []))
      .catch(() => setHistory([]));
  }, [runId]);

  if (runId) return <RunView key={runId} runId={runId} onClose={closeRun} onContinued={openRun} />;

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>All AI helpers</PageTitle>
        <p className="mt-2 max-w-2xl text-[15px] leading-6 text-grey-800">
          Every writing and research helper, including question research. They read the dashboard&apos;s data and can draft unpublished articles.
          They can&apos;t publish or change anything on the website.
        </p>
        <p className="mt-2 text-[13px] text-sand-800">
          Up to {skillLimits.maxConcurrentPerUser} at once · {skillLimits.dailyRunsPerUser} a day · {skillLimits.timeoutMinutes} minutes each
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {skills.map((s) => (
          <HelperCard key={s.id} skill={s} onStarted={openRun} />
        ))}
      </div>

      <Card title="Everything run so far">
        {history.length === 0 ? (
          <p className="text-[14px] text-sand-800">Nothing yet. Start a helper above and it will appear here.</p>
        ) : (
          <ul className="divide-y divide-sand-200 border-y border-sand-200">
            {history.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-ink [overflow-wrap:anywhere]">{runHeading(r.inputs, helperName(r.skillId))}</p>
                  <p className="text-[13px] text-sand-800">
                    {helperName(r.skillId)} · <span title={new Date(r.startedAt).toLocaleString('en-GB')}>{timeAgo(r.startedAt)}</span>
                    {r.requestedBy && r.requestedBy !== 'anonymous' && ` · ${r.requestedBy}`}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <DraftStatus status={r.status} />
                  <button type="button" onClick={() => openRun(r.id)} className={linkClass}>
                    Open<span className="sr-only">: {runHeading(r.inputs, helperName(r.skillId))}</span>
                    <ArrowRight aria-hidden size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <TechnicalDetails>
        <p>Model: {skillModel}</p>
        {history.some((r) => r.stats) && (
          <ul className="mt-2 space-y-1">
            {history
              .filter((r) => r.stats)
              .slice(0, 10)
              .map((r) => (
                <li key={r.id}>
                  {runHeading(r.inputs, helperName(r.skillId))}: {r.stats!.tokens.toLocaleString('en-GB')} tokens
                  {r.stats!.cost > 0 ? `, $${r.stats!.cost.toFixed(3)}` : ''}
                </li>
              ))}
          </ul>
        )}
      </TechnicalDetails>
    </div>
  );
}

function HelperCard({ skill, onStarted }: { skill: SkillConfig; onStarted: (id: string) => void }) {
  const id = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase('/api/skills/runs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skillId: skill.id, inputs: values }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.id) {
        onStarted(d.id);
        return;
      }
      setError(res.status === 429 ? `${d.error ?? 'You have reached the limit for now.'} Try again later.` : d.error ?? "It couldn't start. Try again in a moment.");
    } catch {
      setError("Couldn't reach the dashboard. Check your connection and try again.");
    }
    setBusy(false);
  };

  return (
    <Card title={skill.name}>
      <p className="-mt-2 mb-5 text-[14px] leading-[21px] text-grey-800">{skill.description}.</p>
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        {skill.inputs.map((input) => {
          const fid = `${id}-${input.name}`;
          return (
            <div key={input.name}>
              <label htmlFor={fid} className="block text-[14px] font-semibold text-ink">
                {input.label}
              </label>
              {input.type === 'select' ? (
                <select
                  id={fid}
                  className={`${inputClass} mt-2 cursor-pointer`}
                  value={values[input.name] ?? String(input.default ?? '')}
                  onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.value }))}
                >
                  {(input.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o.charAt(0).toUpperCase() + o.slice(1)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={fid}
                  type={input.type}
                  className={`${inputClass} mt-2`}
                  required={input.required}
                  defaultValue={input.default}
                  placeholder={
                    input.name === 'topic' ? 'e.g. life admin, gifting, caregiving' : input.name === 'question' ? 'e.g. How much does a personal assistant cost in the UK?' : undefined
                  }
                  {...(input.type === 'number' ? { min: 1, max: 50 } : {})}
                  onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.value }))}
                />
              )}
            </div>
          );
        })}
        {error && (
          <p role="alert" className="text-[14px] text-negative">
            {error}
          </p>
        )}
        <div className="mt-auto pt-1">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Starting…' : 'Start'}
            {!busy && <ArrowRight aria-hidden size={16} />}
          </button>
        </div>
      </form>
    </Card>
  );
}

// ------------------------------------------------------------------ one run

/** "2 min 05 sec so far", ticking each second while a draft is being written. */
function Elapsed({ since }: { since?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!since) return null;
  const secs = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  const m = Math.floor(secs / 60);
  const text = m ? `${m} min ${String(secs % 60).padStart(2, '0')} sec` : `${secs} sec`;
  // Not announced every second to screen readers.
  return <span aria-hidden className="figures block text-[13px] text-sand-800">{text} so far</span>;
}

/** Rough word count of the text written so far. */
const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length.toLocaleString('en-GB');

function RunView({ runId, onClose, onContinued }: { runId: string; onClose: () => void; onContinued: (id: string) => void }) {
  const fid = useId();
  const [text, setText] = useState('');
  const [tools, setTools] = useState<ToolEntry[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [status, setStatus] = useState<RunStatus>('running');
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ tokens: number; cost: number } | null>(null);
  const [meta, setMeta] = useState<{ skillId: string; inputs: Record<string, unknown>; requestedBy: string; startedAt?: string } | null>(null);
  const [followUp, setFollowUp] = useState('');
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const bufferRef = useRef('');
  const flushedRef = useRef('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Stream: buffer deltas and flush on an interval so markdown re-renders are cheap.
  useEffect(() => {
    const flush = setInterval(() => {
      if (bufferRef.current === flushedRef.current) return;
      flushedRef.current = bufferRef.current;
      setText(flushedRef.current);
      bottomRef.current?.scrollIntoView({ block: 'nearest' });
    }, 150);
    return () => clearInterval(flush);
  }, [runId]);

  useEffect(() => {
    const loadMeta = () =>
      fetch(withBase(`/api/skills/runs/${runId}`))
        .then((r) => r.json())
        .then((d) => {
          setStats(d.stats ?? null);
          setMeta({ skillId: d.skillId, inputs: d.inputs ?? {}, requestedBy: d.requestedBy, startedAt: d.startedAt });
        })
        .catch(() => undefined);
    // Events applied so far. The stream replays the whole transcript on every (re)connection, and the
    // fallback reads the same list, so this index stops anything being applied twice.
    let seen = 0;
    let sent = 0;
    let finished = false;
    let poll: ReturnType<typeof setInterval> | null = null;

    const apply = (e: RunEvent) => {
      if (e.type === 'text_delta') {
        bufferRef.current += e.text ?? '';
      } else if (e.type === 'message') {
        bufferRef.current = e.text ?? '';
        flushedRef.current = bufferRef.current;
        setText(bufferRef.current);
      } else if (e.type === 'tool_start') {
        setTools((ts) => [...ts, { name: e.toolName ?? '?', args: e.args, isError: false }]);
      } else if (e.type === 'tool_end') {
        setTools((ts) => {
          const copy = [...ts];
          for (let i = copy.length - 1; i >= 0; i--) {
            if (copy[i].name === e.toolName && copy[i].durationMs === undefined) {
              copy[i] = { ...copy[i], isError: !!e.isError, durationMs: e.durationMs ?? 0, output: e.output };
              break;
            }
          }
          return copy;
        });
      } else if (e.type === 'note') {
        setNotes((n) => [...n, e.text ?? '']);
      } else if (e.type === 'status') {
        setStatus((e.status as RunStatus) ?? 'completed');
        if (e.error) setError(e.error);
        if (e.status !== 'running') {
          finished = true;
          es.close();
          if (poll) clearInterval(poll);
          void loadMeta();
        }
      }
    };

    const es = new EventSource(withBase(`/api/skills/runs/${runId}/stream`));
    es.onopen = () => {
      sent = 0;
    };
    es.onmessage = (m) => {
      sent++;
      if (sent <= seen) return;
      seen = sent;
      apply(JSON.parse(m.data) as RunEvent);
    };
    // If the live stream can't be kept open, check the run every few seconds instead.
    es.onerror = () => {
      if (finished || es.readyState !== EventSource.CLOSED || poll) return;
      const check = () =>
        fetch(withBase(`/api/skills/runs/${runId}`), { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { status?: string; error?: string; events?: RunEvent[] } | null) => {
            if (!d || finished) return;
            const events = d.events ?? [];
            for (const e of events.slice(seen)) apply(e);
            seen = Math.max(seen, events.length);
            if (!finished && d.status && d.status !== 'running') apply({ type: 'status', status: d.status as RunStatus, error: d.error ?? undefined });
          })
          .catch(() => undefined);
      void check();
      poll = setInterval(check, 3000);
    };
    void loadMeta();
    return () => {
      finished = true;
      es.close();
      if (poll) clearInterval(poll);
    };
  }, [runId]);

  const name = meta ? helperName(meta.skillId) : 'AI helper';
  const heading = meta ? runHeading(meta.inputs, name) : name;
  const running = status === 'running';
  const steps = summariseSteps(tools.map((t) => ({ name: t.name, isError: t.isError, done: t.durationMs !== undefined })));
  // Raw server errors stay in the technical details; the page says it in plain words.
  const visibleNotes = [...new Set(notes.map(friendlyNote))];
  const fileName = `${heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'draft'}.md`;

  const stop = async () => {
    await fetch(withBase(`/api/skills/runs/${runId}/stop`), { method: 'POST' });
  };

  const send = async () => {
    if (!followUp.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(withBase(`/api/skills/runs/${runId}/messages`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: followUp.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setFollowUp('');
        if (d.id && d.id !== runId) onContinued(d.id);
      } else {
        setError(d.error ?? "That message couldn't be sent. Try again.");
      }
    } catch {
      setError("Couldn't reach the dashboard. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy. Select the text and copy it instead.");
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-x-6">
        <Link href="/blog/drafts" className={linkClass}>
          <ArrowLeft aria-hidden size={15} />
          Drafts
        </Link>
        <button type="button" onClick={onClose} className={linkClass}>
          All AI helpers
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-sand-800">{name}</p>
          <PageTitle>{heading}</PageTitle>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-sand-800">
            <DraftStatus status={status} />
            {meta?.startedAt && <span>Started {formatDateLong(meta.startedAt)}</span>}
            {meta?.requestedBy && meta.requestedBy !== 'anonymous' && <span>by {meta.requestedBy}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {running ? (
            <button type="button" className={secondaryButton} onClick={stop}>
              <Square aria-hidden size={14} />
              Stop
            </button>
          ) : (
            text && (
              <>
                <button type="button" className={secondaryButton} onClick={copy}>
                  {copied ? <Check aria-hidden size={16} /> : <Copy aria-hidden size={16} />}
                  {copied ? 'Copied' : 'Copy text'}
                </button>
                <button type="button" className={secondaryButton} onClick={download}>
                  <Download aria-hidden size={16} />
                  Download
                </button>
              </>
            )
          )}
        </div>
      </div>

      {(error || visibleNotes.length > 0 || status === 'interrupted') && (
        <div role="status" className="space-y-2">
          {status === 'interrupted' && (
            <p className="flex gap-2 rounded-lg bg-sand-100 p-3 text-[14px] text-grey-800">
              <Info aria-hidden size={17} className="mt-0.5 shrink-0 text-sand-800" />
              The dashboard restarted while this was being written. Anything written so far is kept; ask for changes below to carry on.
            </p>
          )}
          {visibleNotes.map((n) => (
            <p key={n} className="flex gap-2 rounded-lg bg-sand-100 p-3 text-[14px] text-grey-800">
              <Info aria-hidden size={17} className="mt-0.5 shrink-0 text-sand-800" />
              {n}
            </p>
          ))}
          {error && !visibleNotes.some((n) => n.startsWith('Something went wrong')) && (
            <p className="flex gap-2 rounded-lg border border-[#e3c7bf] bg-[#fbf3f0] p-3 text-[14px] text-grey-800">
              <AlertCircle aria-hidden size={17} className="mt-0.5 shrink-0 text-negative" />
              {status === 'failed' ? 'Something went wrong while writing. You can ask it to try again below.' : error}
            </p>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card title={running && !text ? 'Getting started' : 'The draft'}>
          {(meta?.skillId === 'blog-draft' || tools.some((t) => t.name === 'generate_blog_image') || /```ya?ml[\s\S]*?^title:/m.test(text)) && (
            <CoverPhoto runId={runId} calls={tools} running={running} output={text} />
          )}
          {text ? (
            <MarkdownView>{text}</MarkdownView>
          ) : (
            <p className="flex items-center gap-2 text-[14px] text-sand-800">
              {running && <Loader2 aria-hidden size={16} className="animate-spin" />}
              {running ? 'The writing will appear here as it happens.' : 'Nothing was written.'}
            </p>
          )}
          {running && text && <span className="inline-block h-4 w-2 animate-pulse bg-ink align-middle" aria-hidden />}
          <div ref={bottomRef} />
          {!running && text && (meta?.skillId === 'blog-draft' || /```ya?ml[\s\S]*?^title:/m.test(text)) && (
            <div className="mt-6">
              <CopyForWebsite output={text} />
              <div className="mt-4">
                <SendToWebsite key={`${runId}-${text.length}`} runId={runId} />
              </div>
            </div>
          )}

          <form
            className="mt-6 border-t border-sand-300 pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label htmlFor={`${fid}-msg`} className="block text-[14px] font-semibold text-ink">
              {running ? 'Give it extra instructions' : 'Ask for changes'}
            </label>
            <p id={`${fid}-hint`} className="text-[13px] text-sand-800">
              {running ? 'It will take them into account as it carries on.' : 'For example: “Make it shorter” or “Add a section on school holidays”. This continues the draft.'}
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id={`${fid}-msg`}
                aria-describedby={`${fid}-hint`}
                className={`${inputClass} flex-1`}
                value={followUp}
                maxLength={2000}
                onChange={(e) => setFollowUp(e.target.value)}
              />
              <button type="submit" className={primaryButton} disabled={!followUp.trim() || sending}>
                {sending ? 'Sending…' : 'Send'}
                {!sending && <ArrowRight aria-hidden size={16} />}
              </button>
            </div>
          </form>
        </Card>

        <div className="space-y-6 self-start xl:sticky xl:top-6">
          <Card title={running ? 'Progress' : 'What it did'}>
            {steps.length === 0 && !(running && text) ? (
              <p className="flex items-center gap-2 text-[14px] text-sand-800">
                {running && <Loader2 aria-hidden size={16} className="shrink-0 animate-spin" />}
                {running ? 'Getting ready. The first step appears in a few seconds.' : 'It wrote this without looking anything up.'}
              </p>
            ) : (
              <ol className="space-y-2.5" aria-live="polite">
                {steps.map((s) => (
                  <li key={s.label} className="flex gap-2.5 text-[14px] leading-5 text-ink">
                    {s.inProgress && running ? (
                      <Loader2 aria-hidden size={16} className="mt-0.5 shrink-0 animate-spin text-sand-800" />
                    ) : s.hadProblem ? (
                      <AlertCircle aria-hidden size={16} className="mt-0.5 shrink-0 text-negative" />
                    ) : (
                      <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-positive" />
                    )}
                    <span>
                      {s.inProgress && running ? `${s.activeLabel}…` : s.label}
                      {s.count > 1 && <span className="text-sand-800"> ({s.count} times)</span>}
                      {s.hadProblem && <span className="block text-[13px] text-sand-800">One attempt didn&apos;t work; it carried on.</span>}
                      {s.inProgress && running && <span className="sr-only"> (in progress)</span>}
                    </span>
                  </li>
                ))}
                {running && !steps.some((s) => s.inProgress) && (
                  <li className="flex gap-2.5 text-[14px] leading-5 text-ink">
                    <Loader2 aria-hidden size={16} className="mt-0.5 shrink-0 animate-spin text-sand-800" />
                    <span>
                      {text ? 'Writing the draft…' : 'Planning the article…'}
                      <span className="block text-[13px] text-sand-800">
                        {text ? `${wordCount(text)} words so far` : 'Working out the angle and structure before it starts writing. This can take a minute or two.'}
                      </span>
                      <Elapsed since={meta?.startedAt} />
                    </span>
                  </li>
                )}
              </ol>
            )}
          </Card>

          <TechnicalDetails>
            {stats && stats.tokens > 0 && (
              <p>
                Usage: {stats.tokens.toLocaleString('en-GB')} tokens{stats.cost > 0 ? `, $${stats.cost.toFixed(3)}` : ''}
              </p>
            )}
            <p className="mt-1">Model: {skillModel}</p>
            {error && <p className="mt-1 [overflow-wrap:anywhere]">Error: {error}</p>}
            {notes.filter((n) => n.startsWith('Error:')).map((n) => (
              <p key={n} className="mt-1 [overflow-wrap:anywhere]">
                {n}
              </p>
            ))}
            {tools.length > 0 && (
              <ol className="mt-3 space-y-1.5">
                {tools.map((t, i) => (
                  <li key={i} className="rounded border border-sand-200 px-2.5 py-2">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-ink">{t.name}</span>
                      <span className="whitespace-nowrap">
                        {t.durationMs !== undefined ? `${Math.round(t.durationMs)} ms` : '…'}
                        {t.isError ? ' · error' : ''}
                      </span>
                    </div>
                    <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-all bg-sand-100 p-1.5 text-[11px] leading-4">
                      {JSON.stringify(t.args, null, 1)}
                    </pre>
                  </li>
                ))}
                {running && !steps.some((s) => s.inProgress) && (
                  <li className="flex gap-2.5 text-[14px] leading-5 text-ink">
                    <Loader2 aria-hidden size={16} className="mt-0.5 shrink-0 animate-spin text-sand-800" />
                    <span>
                      {text ? 'Writing the draft…' : 'Planning the article…'}
                      <span className="block text-[13px] text-sand-800">
                        {text ? `${wordCount(text)} words so far` : 'Working out the angle and structure before it starts writing. This can take a minute or two.'}
                      </span>
                      <Elapsed since={meta?.startedAt} />
                    </span>
                  </li>
                )}
              </ol>
            )}
          </TechnicalDetails>
        </div>
      </div>
    </div>
  );
}
