'use client';

import { useEffect, useRef, useState } from 'react';
import { MarkdownView } from '@/components/MarkdownView';
import { skills, skillLimits, skillModel, type SkillConfig } from '@/skills.config';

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

type RunStatus = 'running' | 'completed' | 'failed' | 'stopped' | 'interrupted';

interface ToolEntry {
  name: string;
  args: unknown;
  isError: boolean;
  durationMs?: number;
  output?: string;
}

const STATUS_STYLE: Record<RunStatus, string> = {
  running: 'border border-[#171717] bg-[#171717] text-white',
  completed: 'border border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]',
  failed: 'border border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]',
  stopped: 'border border-[#d6d3d1] bg-[#f7f5f2] text-[#57534e]',
  interrupted: 'border border-[#fde68a] bg-[#fffbeb] text-[#92600a]',
};

function StatusChip({ status }: { status: RunStatus }) {
  // Deliberately not .pre-heading-sm: its unlayered color would beat the
  // Tailwind text-color utilities and every chip would render grey.
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium uppercase tracking-[2px] ${STATUS_STYLE[status]}`}
    >
      {status === 'running' && <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-white" />}
      {status}
    </span>
  );
}

function summarizeInputs(inputs: Record<string, unknown>): string {
  if (inputs?.continuedFrom) return 'continued run';
  const parts = Object.entries(inputs ?? {})
    .filter(([, v]) => v != null && String(v).trim() !== '')
    .map(([k, v]) => `${k}: ${String(v)}`);
  return parts.slice(0, 2).join(' · ');
}

function relativeTime(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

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
    window.history.pushState(null, '', '/skills');
    setRunId(null);
  };

  const loadHistory = () =>
    fetch('/api/skills/runs')
      .then((r) => r.json())
      .then((d) => setHistory(d.runs ?? []))
      .catch(() => setHistory([]));

  useEffect(() => {
    loadHistory();
  }, [runId]);

  return (
    <div className="space-y-8">
      {!runId && (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="pre-heading">Blog research</p>
            <h1 className="heading-1 mt-1">Skills</h1>
            <p className="body-copy mt-2 max-w-2xl">
              Run blog research grounded in the dashboard&apos;s own data — search demand, blog performance,
              funnel. Read-only except{' '}
              <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">create_opportunity</code>; skills can
              never run <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">bash</code>,{' '}
              <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">write</code> or{' '}
              <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">edit</code>.
            </p>
          </div>
          <p className="pre-heading-sm">
            {skillLimits.maxConcurrentPerUser} concurrent · {skillLimits.dailyRunsPerUser}/day ·{' '}
            {skillLimits.timeoutMinutes} min/run
          </p>
        </div>
      )}

      {runId ? (
        <RunView key={runId} runId={runId} onClose={closeRun} onContinued={openRun} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {skills.map((s) => (
            <SkillCard key={s.id} skill={s} onStarted={openRun} />
          ))}
        </div>
      )}

      <section>
        <div className="flex items-baseline gap-3">
          <h2 className="heading-2">Run history</h2>
          <span className="pre-heading-sm">{history.length} runs</span>
        </div>
        {history.length === 0 ? (
          <p className="body-copy mt-2">
            No runs yet. Start one above — every run is saved with its inputs, output and usage.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr>
                  <th className="pre-heading-sm px-2 pb-1.5">Started</th>
                  <th className="pre-heading-sm px-2 pb-1.5">Run</th>
                  <th className="pre-heading-sm px-2 pb-1.5">By</th>
                  <th className="pre-heading-sm px-2 pb-1.5">Status</th>
                  <th className="pre-heading-sm px-2 pb-1.5 text-right">Tokens</th>
                  <th className="pre-heading-sm px-2 pb-1.5 text-right">Cost</th>
                  <th className="pre-heading-sm px-2 pb-1.5" />
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr
                    key={r.id}
                    className={`border-t border-[#e7e5e4] hover:bg-[#f7f5f2] ${r.id === runId ? 'bg-[#f7f5f2]' : ''}`}
                  >
                    <td
                      className="whitespace-nowrap px-2 py-2.5 text-[#696969]"
                      title={new Date(r.startedAt).toLocaleString('en-GB')}
                    >
                      {relativeTime(r.startedAt)}
                      <span className="mt-0.5 block text-[11px] text-[#898479]">
                        {new Date(r.startedAt).toLocaleString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="font-medium text-[#171717]">
                        {skills.find((s) => s.id === r.skillId)?.name ?? r.skillId}
                      </p>
                      <p className="mt-0.5 max-w-[280px] truncate text-[11px] text-[#696969]">
                        {summarizeInputs(r.inputs) || '—'}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 text-[#696969]">{r.requestedBy}</td>
                    <td className="px-2 py-2.5">
                      <StatusChip status={r.status} />
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">
                      {r.stats?.tokens != null ? r.stats.tokens.toLocaleString('en-GB') : '—'}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">
                      {r.stats && r.stats.cost > 0 ? `$${r.stats.cost.toFixed(3)}` : r.stats ? '—' : '—'}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <button type="button" className="chip" onClick={() => openRun(r.id)}>
                        Open <span aria-hidden>→</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="pre-heading-sm border-t border-[#e7e5e4] pt-4">Model · {skillModel}</p>
    </div>
  );
}

function SkillCard({ skill, onStarted }: { skill: SkillConfig; onStarted: (id: string) => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch('/api/skills/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skillId: skill.id, inputs: values }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) onStarted(d.id);
    else setError(d.error ?? 'Could not start the run');
  };

  return (
    <div className="surface flex flex-col p-6">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-1.5 text-[#898479]">
          ◇
        </span>
        <div>
          <h2 className="heading-2">{skill.name}</h2>
          <p className="mt-1 text-[15px] leading-6 text-[#404040]">{skill.description}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {skill.tools.map((t) => (
          <span key={t} className="border border-[#e7e5e4] px-1.5 py-0.5 text-[11px] text-[#696969]">
            {t}
          </span>
        ))}
      </div>

      <form
        className="mt-5 flex flex-1 flex-col space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        {skill.inputs.map((input) => (
          <label key={input.name} className="block">
            <span className="pre-heading-sm">
              {input.label}
              {input.required && <span style={{ color: 'var(--neg)' }}> *</span>}
            </span>
            {input.type === 'select' ? (
              <select
                className="field mt-1.5 w-full"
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
                type={input.type}
                className="field mt-1.5 w-full"
                required={input.required}
                defaultValue={input.default}
                placeholder={input.name === 'topic' ? 'e.g. life admin, gifting, caregiving' : input.name === 'question' ? 'e.g. How much does a personal assistant cost in the UK?' : undefined}
                {...(input.type === 'number' ? { min: 1, max: 50 } : {})}
                onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.value }))}
              />
            )}
          </label>
        ))}
        {error && (
          <p className="text-sm" style={{ color: 'var(--neg)' }}>
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary mt-auto w-full justify-center">
          {busy ? 'Starting…' : 'Run skill'} <span aria-hidden>→</span>
        </button>
      </form>
    </div>
  );
}

function RunView({
  runId,
  onClose,
  onContinued,
}: {
  runId: string;
  onClose: () => void;
  onContinued: (id: string) => void;
}) {
  const [text, setText] = useState('');
  const [tools, setTools] = useState<ToolEntry[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [status, setStatus] = useState<RunStatus>('running');
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ tokens: number; cost: number } | null>(null);
  const [meta, setMeta] = useState<{ skillId: string; inputs: Record<string, unknown>; requestedBy: string } | null>(null);
  const [followUp, setFollowUp] = useState('');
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
    const es = new EventSource(`/api/skills/runs/${runId}/stream`);
    es.onmessage = (m) => {
      const e: RunEvent = JSON.parse(m.data);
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
            if (copy[i].name === e.toolName && !copy[i].durationMs) {
              copy[i] = { ...copy[i], isError: !!e.isError, durationMs: e.durationMs, output: e.output };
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
        es.close();
        fetch(`/api/skills/runs/${runId}`)
          .then((r) => r.json())
          .then((d) => {
            setStats(d.stats ?? null);
            setMeta({ skillId: d.skillId, inputs: d.inputs ?? {}, requestedBy: d.requestedBy });
          })
          .catch(() => undefined);
      }
    };
    fetch(`/api/skills/runs/${runId}`)
      .then((r) => r.json())
      .then((d) => setMeta({ skillId: d.skillId, inputs: d.inputs ?? {}, requestedBy: d.requestedBy }))
      .catch(() => undefined);
    return () => es.close();
  }, [runId]);

  const skillName = meta ? (skills.find((s) => s.id === meta.skillId)?.name ?? meta.skillId) : 'Skill run';

  const stop = async () => {
    await fetch(`/api/skills/runs/${runId}/stop`, { method: 'POST' });
  };

  const send = async () => {
    if (!followUp.trim()) return;
    const res = await fetch(`/api/skills/runs/${runId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: followUp.trim() }),
    });
    const d = await res.json();
    setFollowUp('');
    if (res.ok && d.id && d.id !== runId) onContinued(d.id);
    else if (!res.ok) setError(d.error ?? 'Could not send the message');
  };

  const exportMd = () => {
    const md = `# ${skillName}\n\n**Status:** ${status}\n**Inputs:** ${summarizeInputs(meta?.inputs ?? {})}\n\n${text}\n\n## Tool calls\n\n${tools
      .map((t) => `- \`${t.name}\`${t.isError ? ' (error)' : ''}: ${JSON.stringify(t.args).slice(0, 160)}`)
      .join('\n')}\n`;
    navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="surface p-6">
      <header className="sticky top-0 z-10 -mx-6 -mt-6 border-b border-[#e7e5e4] bg-white px-6 pb-4 pt-5">
        <button type="button" className="link text-xs" onClick={onClose}>
          ← All skills
        </button>
        <div className="mt-1.5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="pre-heading">Skill run</p>
            <h1 className="heading-1 mt-1">{skillName}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <StatusChip status={status} />
              {meta && summarizeInputs(meta.inputs) && (
                <span className="text-xs text-[#696969]">{summarizeInputs(meta.inputs)}</span>
              )}
              {stats && stats.tokens > 0 && (
                <span className="text-xs tabular-nums text-[#696969]">
                  {stats.tokens.toLocaleString('en-GB')} tokens
                  {stats.cost > 0 ? ` · $${stats.cost.toFixed(3)}` : ''}
                </span>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            {status === 'running' ? (
              <button type="button" className="btn-compact" onClick={stop}>
                Stop <span aria-hidden>■</span>
              </button>
            ) : (
              <button type="button" className="chip" onClick={exportMd}>
                {copied ? 'Copied ✓' : 'Export markdown'} <span aria-hidden>→</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {error && (
        <p
          className="mt-4 px-3 py-2 text-sm"
          style={{ background: 'var(--wash)', color: 'var(--neg)' }}
        >
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          {text ? (
            <>
              <p className="pre-heading-sm mb-2">Assistant output</p>
              <MarkdownView>{text}</MarkdownView>
            </>
          ) : (
            <p className="text-sm italic text-[#898479]">
              {status === 'running' ? 'Output will stream here…' : 'No output was produced.'}
            </p>
          )}
          {status === 'running' && text && (
            <span className="inline-block h-4 w-2 animate-pulse bg-[#171717] align-middle" aria-hidden />
          )}

          {notes.length > 0 && (
            <ul className="diamond mt-5 space-y-1 border-t border-[#e7e5e4] pt-4 text-sm text-[#696969]">
              {notes.map((n, i) => (
                <li key={i} className="compact">
                  {n}
                </li>
              ))}
            </ul>
          )}
          <div ref={bottomRef} />

          <div className="mt-6 border-t border-[#e7e5e4] pt-4">
            <span className="pre-heading-sm">Follow-up</span>
            <div className="mt-1.5 flex gap-2">
              <input
                className="field flex-1"
                placeholder={status === 'running' ? 'Steer the running skill…' : 'Ask a follow-up to continue this run…'}
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void send();
                }}
              />
              <button
                type="button"
                className="btn-compact disabled:cursor-not-allowed disabled:opacity-45"
                onClick={send}
                disabled={!followUp.trim()}
              >
                Send <span aria-hidden>→</span>
              </button>
            </div>
          </div>
        </div>

        <aside className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h3 className="heading-3">Tool calls</h3>
            <span className="pre-heading-sm">{tools.length}</span>
          </div>
          {tools.length === 0 ? (
            <p className="mt-2 text-xs text-[#696969]">
              {status === 'running' ? 'Working…' : 'None.'}
            </p>
          ) : (
            <ol className="mt-3 space-y-1.5">
              {tools.map((t, i) => (
                <li key={i} className="border border-[#e7e5e4] px-2.5 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-[#171717]">
                      <span className="mr-1.5 text-[#898479]" aria-hidden>
                        ◇
                      </span>
                      {t.name}
                    </span>
                    <span className={`whitespace-nowrap text-[12px] ${(t.durationMs ?? 0) >= 1000 ? 'font-semibold text-[#171717]' : 'text-[#696969]'}`}>
                      {t.durationMs != null ? `${Math.round(t.durationMs)}ms` : '…'}
                      {t.isError ? ' · error' : ''}
                    </span>
                  </div>
                  <details>
                    <summary className="mt-0.5 cursor-pointer text-[10px] text-[#898479]">args</summary>
                    <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all bg-[#f7f5f2] p-1.5 text-[11px] leading-4 text-[#404040]">
                      {JSON.stringify(t.args, null, 1)}
                    </pre>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}
