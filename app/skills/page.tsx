'use client';

import { useEffect, useRef, useState } from 'react';
import { skills, skillLimits, type SkillConfig } from '@/skills.config';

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
  status: string;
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

export default function SkillsPage() {
  const [history, setHistory] = useState<RunSummary[]>([]);
  const [runId, setRunId] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);

  const loadHistory = () =>
    fetch('/api/skills/runs')
      .then((r) => r.json())
      .then((d) => setHistory(d.runs ?? []))
      .catch(() => setHistory([]));

  useEffect(() => {
    loadHistory();
  }, [refresh]);

  return (
    <div className="space-y-6">
      <div>
        <p className="pre-heading">Pi skills</p>
        <h1 className="heading-1 mt-1">Skills</h1>
        <p className="body-copy mt-2 max-w-2xl">
          Run blog research skills grounded in the dashboard&apos;s own data. Tools are read-only except{' '}
          <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">create_opportunity</code>; skills can
          never run <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">bash</code>,{' '}
          <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">write</code>, or{' '}
          <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">edit</code>.
        </p>
      </div>

      {runId ? (
        <RunView
          key={runId}
          runId={runId}
          onClose={() => {
            setRunId(null);
            setRefresh((n) => n + 1);
          }}
          onContinued={(newId) => setRunId(newId)}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {skills.map((s) => (
            <SkillCard key={s.id} skill={s} onStarted={(id) => setRunId(id)} />
          ))}
        </div>
      )}

      <section>
        <h2 className="heading-2">Run history</h2>
        {history.length === 0 ? (
          <p className="body-copy mt-2">No runs yet. Start one above — every run is saved with its inputs, output and cost.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr>
                  <th className="pre-heading-sm px-2 pb-1">Started</th>
                  <th className="pre-heading-sm px-2 pb-1">Skill</th>
                  <th className="pre-heading-sm px-2 pb-1">By</th>
                  <th className="pre-heading-sm px-2 pb-1">Status</th>
                  <th className="pre-heading-sm px-2 pb-1 text-right">Tokens</th>
                  <th className="pre-heading-sm px-2 pb-1 text-right">Cost</th>
                  <th className="pre-heading-sm px-2 pb-1" />
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.id} className="border-t border-[#e7e5e4]">
                    <td className="whitespace-nowrap px-2 py-1.5 text-[#696969]">
                      {new Date(r.startedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-2 py-1.5 text-[#171717]">{r.skillId}</td>
                    <td className="px-2 py-1.5 text-[#696969]">{r.requestedBy}</td>
                    <td className="px-2 py-1.5">
                      <span className="pre-heading-sm border border-[#e7e5e4] px-1.5 py-0.5">{r.status}</span>
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{r.stats?.tokens?.toLocaleString('en-GB') ?? '—'}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{r.stats?.cost != null ? `$${r.stats.cost.toFixed(3)}` : '—'}</td>
                    <td className="px-2 py-1.5 text-right">
                      <button type="button" className="btn-compact" onClick={() => setRunId(r.id)}>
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

      <p className="text-xs text-[#696969]">
        Limits: {skillLimits.maxConcurrentPerUser} concurrent, {skillLimits.dailyRunsPerUser}/day per user,{' '}
        {skillLimits.timeoutMinutes} min timeout per run.
      </p>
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
    <div className="surface p-5">
      <h2 className="heading-3">{skill.name}</h2>
      <p className="mt-1 text-sm text-[#404040]">{skill.description}</p>
      <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void start(); }}>
        {skill.inputs.map((input) => (
          <label key={input.name} className="block">
            <span className="pre-heading-sm">
              {input.label}
              {input.required && <span style={{ color: 'var(--neg)' }}> *</span>}
            </span>
            {input.type === 'select' ? (
              <select
                className="field mt-1 w-full"
                value={values[input.name] ?? String(input.default ?? '')}
                onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.value }))}
              >
                {(input.options ?? []).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={input.type}
                className="field mt-1 w-full"
                required={input.required}
                defaultValue={input.default}
                onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.value }))}
              />
            )}
          </label>
        ))}
        {error && <p className="text-sm" style={{ color: 'var(--neg)' }}>{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full justify-center">
          {busy ? 'Starting…' : 'Run skill'} <span aria-hidden>→</span>
        </button>
      </form>
      <p className="mt-3 text-xs text-[#696969]">Tools: {skill.tools.join(', ')}</p>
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
  const [status, setStatus] = useState<string>('running');
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ tokens: number; cost: number } | null>(null);
  const [followUp, setFollowUp] = useState('');
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const es = new EventSource(`/api/skills/runs/${runId}/stream`);
    es.onmessage = (m) => {
      const e: RunEvent = JSON.parse(m.data);
      if (e.type === 'text_delta') {
        setText((t) => t + (e.text ?? ''));
      } else if (e.type === 'message') {
        setText(e.text ?? '');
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
        setStatus(e.status ?? 'completed');
        if (e.error) setError(e.error);
        es.close();
        fetch(`/api/skills/runs/${runId}`)
          .then((r) => r.json())
          .then((d) => setStats(d.stats ?? null))
          .catch(() => undefined);
      }
    };
    es.onerror = () => {
      /* stream ends when the run settles; polling fills gaps */
    };
    return () => es.close();
  }, [runId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [text]);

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
    const md = `# Skill run ${runId}\n\n**Status:** ${status}\n\n${text}\n\n## Tool calls\n\n${tools
      .map((t) => `- \`${t.name}\`${t.isError ? ' (error)' : ''}: ${JSON.stringify(t.args).slice(0, 160)}`)
      .join('\n')}\n`;
    navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="surface p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="heading-2">Skill run</h2>
          <p className="pre-heading-sm mt-1">
            {status.toUpperCase()} · {tools.length} tool calls{stats ? ` · ${stats.tokens.toLocaleString('en-GB')} tokens · $${stats.cost.toFixed(3)}` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          {status === 'running' ? (
            <button type="button" className="btn-compact" onClick={stop}>
              Stop <span aria-hidden>■</span>
            </button>
          ) : (
            <button type="button" className="btn-compact" onClick={exportMd}>
              {copied ? 'Copied ✓' : 'Export markdown'} <span aria-hidden>→</span>
            </button>
          )}
          <button type="button" className="chip" onClick={onClose}>
            Back to skills
          </button>
        </div>
      </header>

      {error && (
        <p className="mt-3 px-3 py-2 text-sm" style={{ background: 'var(--wash)', color: 'var(--neg)' }}>
          {error}
        </p>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_280px]">
        <div>
          <div className="whitespace-pre-wrap border border-[#e7e5e4] p-4 text-sm leading-6 text-[#404040]" style={{ minHeight: 240 }}>
            {text || (status === 'running' ? 'Waiting for the first output…' : 'No output.')}
            {status === 'running' && <span className="ml-1 inline-block animate-pulse">▍</span>}
          </div>
          {notes.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-[#696969]">
              {notes.map((n, i) => (
                <li key={i}>
                  <span aria-hidden>◇</span> {n}
                </li>
              ))}
            </ul>
          )}
          <div ref={bottomRef} />
          <div className="mt-3 flex gap-2">
            <input
              className="field flex-1"
              placeholder={status === 'running' ? 'Steer the running skill…' : 'Send a follow-up to continue…'}
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void send();
              }}
            />
            <button type="button" className="btn-compact" onClick={send}>
              Send <span aria-hidden>→</span>
            </button>
          </div>
        </div>

        <aside>
          <h3 className="heading-3">Tool calls</h3>
          {tools.length === 0 ? (
            <p className="mt-2 text-xs text-[#696969]">None yet.</p>
          ) : (
            <ol className="mt-2 space-y-1.5">
              {tools.map((t, i) => (
                <li key={i} className="border border-[#e7e5e4] px-2 py-1.5 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-[#171717]">{t.name}</span>
                    <span className="text-[#696969]">
                      {t.durationMs != null ? `${Math.round(t.durationMs)}ms` : '…'} {t.isError ? '· error' : ''}
                    </span>
                  </div>
                  <details>
                    <summary className="cursor-pointer text-[#696969]">args</summary>
                    <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all text-[10px] text-[#404040]">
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
