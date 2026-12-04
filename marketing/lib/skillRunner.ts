import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createAgentSession,
  ModelRuntime,
  SessionManager,
  type AgentSession,
  type AgentSessionEvent,
} from '@earendil-works/pi-coding-agent';
import { getDb } from './db/client';
import { skillRuns } from './db/schema';
import type { RealPhoto } from './blog/unsplash';
import { and, count, desc, eq, gt } from 'drizzle-orm';
import { buildSkillTools, SKILL_TOOL_NAMES } from './skillTools';
import { skillLimits, skillModel, skills, type SkillConfig } from '@/skills.config';

/**
 * Skill runs (spec 13): an in-process Pi agent session per run, with the
 * dashboard's read-only tools only. Runs stream events to the UI via SSE and
 * persist their transcript to Postgres. The pi session file is kept so a past
 * run can be reopened and continued.
 */

export type RunEvent =
  | { type: 'text_delta'; text: string }
  | { type: 'message'; text: string }
  | { type: 'tool_start'; toolName: string; args: unknown }
  | { type: 'tool_end'; toolName: string; isError: boolean; durationMs?: number; output?: string }
  | { type: 'note'; text: string }
  | { type: 'status'; status: RunStatus; error?: string };

export type RunStatus = 'running' | 'completed' | 'failed' | 'stopped' | 'interrupted';

export interface RunRecord {
  id: string;
  skillId: string;
  requestedBy: string;
  inputs: Record<string, unknown>;
  status: RunStatus;
  error?: string;
  events: RunEvent[];
  output: string;
  stats: { tokens: number; cost: number } | null;
  sessionPath: string | null;
  startedAt: number;
  finishedAt: number | null;
  listeners: Set<(e: RunEvent) => void>;
  session: AgentSession | null;
  textBuffer: string;
  /** Set when the AI service ended an answer with an error (e.g. its content filter). */
  providerError?: string;
  promptActive: boolean;
}

// Shared across route bundles (Next.js gives each route its own module scope).
const g = globalThis as unknown as { __skillRuns?: Map<string, RunRecord> };
const registry = (g.__skillRuns ??= new Map<string, RunRecord>());

export const SESSION_DIR = path.join(process.cwd(), '.skill-sessions');

export function getSkillConfig(skillId: string): SkillConfig | undefined {
  return skills.find((s) => s.id === skillId);
}

export function getRun(id: string): RunRecord | undefined {
  return registry.get(id);
}

export function activeRunCount(user: string): number {
  let n = 0;
  for (const r of registry.values()) if (r.status === 'running' && r.requestedBy === user) n++;
  return n;
}

function emit(run: RunRecord, e: RunEvent) {
  run.events.push(e);
  for (const l of run.listeners) {
    try {
      l(e);
    } catch {
      /* listener gone */
    }
  }
}

type SkillModel = Awaited<ReturnType<ModelRuntime['getAvailable']>>[number];
let cachedRuntime: ModelRuntime | null = null;

/**
 * Skill runs use exactly one model: skillModel from skills.config.ts
 * (Claude Sonnet 5.5 through OpenRouter). No fallbacks — if its credentials are missing, fail
 * clearly rather than silently swapping models.
 */
async function resolveModel(): Promise<{ runtime: ModelRuntime; model: SkillModel }> {
  const runtime = (cachedRuntime ??= await ModelRuntime.create());
  const [provider, ...idParts] = skillModel.split('/');
  const id = idParts.join('/');
  const model =
    runtime.getModel(provider, id) ?? (await runtime.getAvailable()).find((m) => m.provider === provider && m.id === id);
  if (!model) {
    throw new Error(
      `Skill model "${skillModel}" is not available — check its credentials (OPENROUTER_API_KEY for OpenRouter, otherwise provider "${provider}" in ~/.pi/agent/auth.json).`
    );
  }
  return { runtime, model };
}

/** Shared reference files a skill can include with a line like `@include blog-writing-rules`. */
const INCLUDE = /^@include ([a-z0-9-]+)\s*$/gm;

async function loadSkillBody(skillId: string): Promise<string> {
  const dir = path.join(process.cwd(), 'skills');
  const body = await fs.readFile(path.join(dir, skillId, 'SKILL.md'), 'utf8');
  const names = [...new Set([...body.matchAll(INCLUDE)].map((m) => m[1]))];
  const files = await Promise.all(names.map((n) => fs.readFile(path.join(dir, '_shared', `${n}.md`), 'utf8')));
  const byName = new Map(names.map((n, i) => [n, files[i]]));
  return body.replace(INCLUDE, (_, n: string) => `\n<reference name="${n}">\n${byName.get(n)}\n</reference>\n`);
}

function buildPrompt(skill: SkillConfig, body: string, inputs: Record<string, unknown>): string {
  const inputLines = Object.entries(inputs)
    .map(([k, v]) => `- ${k}: ${String(v)}`)
    .join('\n');
  return `You are running the "${skill.name}" skill inside the BlckBx Growth Dashboard.

House rules:
- Ground every claim in tool outputs. Never invent numbers. When data is thin, say so.
- Label evidence quality (measured / estimated / unknown) and note GSC's 2-day lag.
- Research is the default. Draft a complete article only when the user explicitly requests one; never publish.
- The only allowed side effects are create_opportunity and (when the run input generate_image is yes and the user requests an image) one paid generate_blog_image call. Do not retry paid image generation.
- Return markdown. If drafting is requested, include the complete article; keep only the evidence summary compact.

## Skill instructions

${body}

## Run inputs

${inputLines || '(none)'}
`;
}

/** How hard the model thinks before answering. Low keeps a draft to a few minutes. */
const SKILL_THINKING = 'low' as const;

/** The AI service's stop reason, in words staff can act on. */
export function providerErrorText(raw: string | undefined): string {
  if (raw && /content[_ ]?filter/i.test(raw)) {
    return "The AI service refused to write about this topic (its safety filter stopped it). Try wording the topic differently, for example without the names of violent games, films or brands.";
  }
  return `The AI service stopped before finishing${raw ? ` (${raw})` : ''}. Try again, or contact the tech team if it keeps happening.`;
}

/** Forward session events into the run record (transcript + SSE listeners). */
function attachBridge(run: RunRecord) {
  run.session!.subscribe((event: AgentSessionEvent) => {
    try {
      if (event.type === 'message_update') {
        const ev = event.assistantMessageEvent;
        if (ev?.type === 'text_delta' && typeof ev.delta === 'string') {
          run.textBuffer += ev.delta;
          emit(run, { type: 'text_delta', text: ev.delta });
        }
      } else if (event.type === 'message_end') {
        const msg = (event as { message?: { role?: string; stopReason?: string; errorMessage?: string } }).message;
        if (msg?.role === 'assistant' && msg.stopReason === 'error') run.providerError = providerErrorText(msg.errorMessage);
        const t = run.textBuffer.trim();
        run.textBuffer = '';
        if (t) {
          run.output = t;
          emit(run, { type: 'message', text: t });
        }
      } else if (event.type === 'tool_execution_start') {
        emit(run, { type: 'tool_start', toolName: event.toolName, args: event.args });
      } else if (event.type === 'tool_execution_end') {
        const out = (event.result as { content?: { text?: string }[] } | undefined)?.content?.[0]?.text;
        emit(run, {
          type: 'tool_end',
          toolName: event.toolName,
          isError: Boolean(event.isError),
          durationMs: event.durationMs,
          output: typeof out === 'string' ? out.slice(0, 500) : undefined,
        });
      } else if (event.type === 'agent_settled') {
        if (event.aborted && run.status === 'running') {
          emit(run, { type: 'note', text: 'Run was stopped.' });
        }
      }
    } catch (err) {
      console.warn('[skill-runner] event handling failed:', err);
    }
  });
}

/** Send one prompt with a timeout guard; settles the run when it finishes. */
function launchPrompt(run: RunRecord, text: string) {
  run.promptActive = true;
  run.providerError = undefined;
  const timeout = setTimeout(() => {
    if (run.status === 'running') {
      emit(run, { type: 'note', text: `Run timed out after ${skillLimits.timeoutMinutes} minutes.` });
      void stopRun(run.id);
    }
  }, skillLimits.timeoutMinutes * 60_000);
  void run
    .session!.prompt(text)
    .then(() => {
      if (run.status === 'running' && run.providerError) {
        emit(run, { type: 'note', text: run.providerError });
        return finishRun(run.id, 'failed', run.providerError);
      }
      return finishRun(run.id, run.status === 'running' ? 'completed' : run.status);
    })
    .catch((err: Error) => {
      emit(run, { type: 'note', text: `Error: ${err.message}` });
      finishRun(run.id, 'failed', err.message);
    })
    .finally(() => clearTimeout(timeout));
}

function newRun(
  id: string,
  skillId: string,
  requestedBy: string,
  inputs: Record<string, unknown>,
  session: AgentSession,
  sessionPath: string | null
): RunRecord {
  const run: RunRecord = {
    id,
    skillId,
    requestedBy,
    inputs,
    status: 'running',
    events: [],
    output: '',
    stats: null,
    sessionPath: session.sessionFile ?? sessionPath,
    startedAt: Date.now(),
    finishedAt: null,
    listeners: new Set(),
    session,
    textBuffer: '',
    promptActive: false,
  };
  registry.set(id, run);
  attachBridge(run);
  return run;
}

export async function startRun(skillId: string, inputs: Record<string, unknown>, requestedBy: string) {
  const skill = getSkillConfig(skillId);
  if (!skill) throw new Error(`Unknown skill "${skillId}"`);

  if (activeRunCount(requestedBy) >= skillLimits.maxConcurrentPerUser) {
    throw new Error(`Concurrent run limit reached (${skillLimits.maxConcurrentPerUser}). Stop a run first.`);
  }
  const db = getDb();
  if (db) {
    const [{ n }] = await db
      .select({ n: count() })
      .from(skillRuns)
      .where(and(eq(skillRuns.requestedBy, requestedBy), gt(skillRuns.startedAt, new Date(Date.now() - 86_400_000))));
    if (Number(n) >= skillLimits.dailyRunsPerUser) {
      throw new Error(`Daily run limit reached (${skillLimits.dailyRunsPerUser} per user).`);
    }
  }

  const id = crypto.randomUUID();
  if (db) await db.insert(skillRuns).values({ id, skillId, requestedBy, inputs, status: 'running' });

  const body = await loadSkillBody(skillId);
  const { runtime, model } = await resolveModel();
  const { session } = await createAgentSession({
    cwd: process.cwd(),
    // Only the dashboard's tools may run, and custom tools must be named in
    // `tools` to be active (the allowlist also excludes every built-in).
    tools: [...SKILL_TOOL_NAMES],
    excludeTools: ['bash', 'write', 'edit', 'read', 'grep', 'find', 'ls', 'exec'],
    customTools: buildSkillTools(inputs.generate_image === 'yes'),
    model,
    modelRuntime: runtime,
    // 'high' spent over five minutes planning a single draft before writing a word.
    thinkingLevel: SKILL_THINKING,
    sessionManager: SessionManager.create(process.cwd(), SESSION_DIR),
  });

  const run = newRun(id, skillId, requestedBy, inputs, session, session.sessionFile ?? null);
  launchPrompt(run, buildPrompt(skill, body, inputs));
  return { id };
}

async function finishRun(id: string, status: RunStatus, error?: string) {
  const run = registry.get(id);
  if (!run || run.finishedAt) return;
  run.status = status;
  run.error = error;
  run.finishedAt = Date.now();
  run.promptActive = false;
  try {
    const stats = run.session?.getSessionStats();
    if (stats) run.stats = { tokens: stats.tokens.total, cost: stats.cost };
  } catch {
    /* stats unavailable */
  }
  emit(run, { type: 'status', status, error });

  const db = getDb();
  if (db) {
    // Store everything except live deltas (message events carry the full text).
    const transcript = run.events.filter((e) => e.type !== 'text_delta');
    await db
      .update(skillRuns)
      .set({
        status,
        error: error ?? null,
        transcript,
        output: run.output || null,
        stats: run.stats,
        sessionPath: run.sessionPath,
        finishedAt: new Date(),
      })
      .where(eq(skillRuns.id, id));
  }
  run.session?.dispose();
  run.session = null;
}

export async function stopRun(id: string): Promise<void> {
  const run = registry.get(id);
  if (!run) throw new Error('Run not found');
  if (run.status !== 'running') return;
  await run.session?.abort();
  await finishRun(id, 'stopped');
}

/** Steer a live run, or send a prompt on an idle-but-open session. */
export async function messageRun(id: string, text: string): Promise<void> {
  const run = registry.get(id);
  if (!run) throw new Error('Run not found');
  if (run.promptActive && run.status === 'running') {
    await run.session!.steer(text);
    return;
  }
  if (!run.session) throw new Error('Run has no live session');
  run.status = 'running';
  run.finishedAt = null;
  emit(run, { type: 'status', status: 'running' });
  launchPrompt(run, text);
}

/** Reopen a finished run's saved session under a fresh run record. */
export async function continueRun(
  sessionPath: string,
  skillId: string,
  requestedBy: string,
  originalInputs: Record<string, unknown> = {}
): Promise<{ id: string }> {
  const skill = getSkillConfig(skillId);
  if (!skill) throw new Error(`Unknown skill "${skillId}"`);
  const { runtime, model } = await resolveModel();
  const { session } = await createAgentSession({
    cwd: process.cwd(),
    tools: [...SKILL_TOOL_NAMES],
    excludeTools: ['bash', 'write', 'edit', 'read', 'grep', 'find', 'ls', 'exec'],
    customTools: buildSkillTools(originalInputs.generate_image === 'yes'),
    model,
    modelRuntime: runtime,
    // 'high' spent over five minutes planning a single draft before writing a word.
    thinkingLevel: SKILL_THINKING,
    sessionManager: SessionManager.open(sessionPath),
  });

  const id = crypto.randomUUID();
  const continuedInputs = { ...originalInputs, continuedFrom: sessionPath };
  newRun(id, skillId, requestedBy, continuedInputs, session, sessionPath);
  const db = getDb();
  if (db) {
    await db.insert(skillRuns).values({
      id,
      skillId,
      requestedBy,
      inputs: continuedInputs,
      status: 'running',
      sessionPath: session.sessionFile ?? sessionPath,
    });
  }
  return { id };
}

/** Resolve run state for the UI: live if in memory, else the stored record. */
/** A real photo chosen as a draft's cover. */
export interface RunCover {
  source: 'unsplash';
  photo: RealPhoto;
  chosenBy: string;
  chosenAt: string;
}

export async function getRunCover(id: string): Promise<RunCover | null> {
  const db = getDb();
  if (!db) return null;
  const [row] = await db.select({ cover: skillRuns.cover }).from(skillRuns).where(eq(skillRuns.id, id)).limit(1);
  return (row?.cover as RunCover | null) ?? null;
}

/** Saves (or with null, removes) a draft's chosen real photo. False if the draft doesn't exist. */
export async function setRunCover(id: string, cover: RunCover | null): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  const rows = await db.update(skillRuns).set({ cover }).where(eq(skillRuns.id, id)).returning({ id: skillRuns.id });
  return rows.length > 0;
}

export async function loadRun(id: string): Promise<{
  id: string;
  skillId: string;
  requestedBy: string;
  inputs: Record<string, unknown>;
  status: string;
  error?: string | null;
  events: RunEvent[];
  output?: string | null;
  stats?: { tokens: number; cost: number } | null;
  sessionPath?: string | null;
  /** ISO time the run started. */
  startedAt: string;
  /** A real cover photo chosen for the draft, if any. */
  cover: RunCover | null;
  live: boolean;
} | null> {
  const live = registry.get(id);
  if (live) {
    return {
      id: live.id,
      skillId: live.skillId,
      requestedBy: live.requestedBy,
      inputs: live.inputs,
      status: live.status,
      error: live.error,
      events: live.events,
      output: live.output,
      stats: live.stats,
      sessionPath: live.sessionPath,
      startedAt: new Date(live.startedAt).toISOString(),
      cover: await getRunCover(id),
      live: true,
    };
  }
  const db = getDb();
  if (!db) return null;
  const [row] = await db.select().from(skillRuns).where(eq(skillRuns.id, id)).limit(1);
  if (!row) return null;
  return {
    id: row.id,
    skillId: row.skillId,
    requestedBy: row.requestedBy,
    inputs: (row.inputs as Record<string, unknown>) ?? {},
    status: row.status,
    error: row.error,
    events: (row.transcript as RunEvent[]) ?? [],
    output: row.output,
    stats: (row.stats as { tokens: number; cost: number } | null) ?? null,
    sessionPath: row.sessionPath,
    startedAt: row.startedAt.toISOString(),
    cover: (row.cover as RunCover | null) ?? null,
    live: false,
  };
}

export async function listRuns(limit = 25) {
  const db = getDb();
  if (!db) return [];
  return db.select().from(skillRuns).orderBy(desc(skillRuns.startedAt)).limit(limit);
}

/**
 * Reconcile: rows marked running whose process is gone (not in this registry)
 * are interrupted runs — the in-process SDK cannot survive a server restart.
 */
export async function markInterruptedRuns() {
  const db = getDb();
  if (!db) return;
  const stale = await db.select().from(skillRuns).where(eq(skillRuns.status, 'running'));
  for (const row of stale) {
    if (!registry.has(row.id)) {
      await db
        .update(skillRuns)
        .set({ status: 'interrupted', finishedAt: new Date(), error: 'Server restarted during the run.' })
        .where(eq(skillRuns.id, row.id));
    }
  }
}
