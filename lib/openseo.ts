import 'server-only';
import { getEnv } from './env';
import { normalizePath } from './paths';

/**
 * Read-only OpenSEO client. Calls the self-hosted MCP endpoint server-side with
 * an API key. Only free, read-only tools are allowed: nothing here can spend
 * DataForSEO credits, start audits or change OpenSEO data.
 */
export const OPENSEO_FREE_READ_TOOLS = ['list_projects', 'get_audit_issues', 'get_rank_tracker'] as const;
type FreeReadTool = (typeof OPENSEO_FREE_READ_TOOLS)[number];

export class OpenSeoError extends Error {}

function parseBody(raw: string, contentType: string): unknown {
  if (contentType.includes('text/event-stream')) {
    const data = raw
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim())
      .filter(Boolean)
      .pop();
    return data ? JSON.parse(data) : null;
  }
  return JSON.parse(raw);
}

async function rpc(method: string, params: unknown): Promise<Record<string, unknown>> {
  const env = getEnv();
  if (!env.openseo.apiKey) throw new OpenSeoError('OpenSEO is not connected (set OPENSEO_API_KEY).');
  const res = await fetch(`${env.openseo.url}/mcp`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.openseo.apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-06-18',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  });
  const raw = await res.text();
  if (!res.ok) throw new OpenSeoError(`OpenSEO request failed (${res.status}): ${raw.slice(0, 200)}`);
  const body = parseBody(raw, res.headers.get('content-type') ?? '') as { result?: Record<string, unknown>; error?: { message?: string } };
  if (body?.error) throw new OpenSeoError(`OpenSEO error: ${body.error.message ?? 'unknown'}`);
  return body?.result ?? {};
}

export async function callOpenSeoTool(name: FreeReadTool, args: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  if (!(OPENSEO_FREE_READ_TOOLS as readonly string[]).includes(name)) {
    throw new OpenSeoError(`OpenSEO tool "${name}" is not on the free read-only allowlist.`);
  }
  await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'blckbx-growth-dashboard', version: '0.1.0' },
  });
  const result = await rpc('tools/call', { name, arguments: args });
  const text = ((result.content as { text?: string }[] | undefined) ?? []).map((c) => c.text ?? '').join('\n');
  if (result.isError) throw new OpenSeoError(text.slice(0, 300) || `OpenSEO tool ${name} failed.`);
  return (result.structuredContent as Record<string, unknown>) ?? {};
}

export interface OpenSeoIssue {
  severity: 'critical' | 'warning' | 'info';
  title: string;
  url: string;
  howToFix: string | null;
}

export interface OpenSeoOverview {
  connected: boolean;
  message?: string;
  project?: { name: string; domain: string | null; url: string };
  audit: {
    summary: { title: string; severity: string; count: number }[];
    topIssues: OpenSeoIssue[];
    /** Issue counts per normalised page path. */
    byPath: Record<string, { critical: number; warning: number; info: number }>;
  } | null;
  auditMessage?: string;
  rankings: { keyword: string; position: number | null; previous: number | null; url: string | null }[] | null;
  rankingsMessage?: string;
}

const str = (v: unknown) => (typeof v === 'string' ? v : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Pure shaping of the audit tool output — tested without network. */
export function shapeAudit(structured: Record<string, unknown>): NonNullable<OpenSeoOverview['audit']> {
  const summary = ((structured.summary as Record<string, unknown>[]) ?? []).map((s) => ({
    title: str(s.title) ?? str(s.issueType) ?? 'Issue',
    severity: str(s.severity) ?? 'info',
    count: num(s.count) ?? 0,
  }));
  const issues = ((structured.issues as Record<string, unknown>[]) ?? []).map((i) => ({
    severity: (['critical', 'warning', 'info'].includes(String(i.severity)) ? i.severity : 'info') as OpenSeoIssue['severity'],
    title: str(i.title) ?? 'Issue',
    url: str(i.url) ?? '',
    howToFix: str(i.howToFix),
  }));
  const byPath: Record<string, { critical: number; warning: number; info: number }> = {};
  for (const issue of issues) {
    if (!issue.url) continue;
    const key = normalizePath(issue.url);
    byPath[key] ??= { critical: 0, warning: 0, info: 0 };
    byPath[key][issue.severity] += 1;
  }
  return { summary, topIssues: issues.filter((i) => i.severity !== 'info').slice(0, 15), byPath };
}

let cache: { at: number; value: OpenSeoOverview } | null = null;
const CACHE_MS = 10 * 60 * 1000;

export async function getOpenSeoOverview(): Promise<OpenSeoOverview> {
  const env = getEnv();
  if (!env.openseo.available) {
    return { connected: false, message: 'OpenSEO is not connected yet.', audit: null, rankings: null };
  }
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;

  const { projects = [] } = (await callOpenSeoTool('list_projects')) as { projects?: Record<string, unknown>[] };
  const project =
    projects.find((p) => p.id === env.openseo.projectId) ??
    projects.find((p) => String(p.domain ?? '').includes('blckbx')) ??
    projects[0];
  if (!project) {
    return { connected: true, message: 'OpenSEO has no project for the website yet.', audit: null, rankings: null };
  }
  const projectId = String(project.id);
  const overview: OpenSeoOverview = {
    connected: true,
    project: { name: String(project.name ?? ''), domain: str(project.domain), url: str(project.url) ?? env.openseo.url },
    audit: null,
    rankings: null,
  };

  try {
    overview.audit = shapeAudit(await callOpenSeoTool('get_audit_issues', { projectId, limit: 500 }));
  } catch (err) {
    overview.auditMessage = err instanceof Error ? err.message : 'No website health check found yet.';
  }

  try {
    const { configs = [] } = (await callOpenSeoTool('get_rank_tracker', { projectId })) as { configs?: Record<string, unknown>[] };
    if (configs.length === 0) {
      overview.rankingsMessage = 'No keywords are being tracked yet.';
    } else {
      const tracker = await callOpenSeoTool('get_rank_tracker', { projectId, trackerId: String(configs[0].id), limit: 50 });
      const rows = ((tracker.results as { rows?: Record<string, unknown>[] } | undefined)?.rows ?? []);
      overview.rankings = rows.map((r) => {
        const desktop = (r.desktop ?? {}) as Record<string, unknown>;
        const mobile = (r.mobile ?? {}) as Record<string, unknown>;
        return {
          keyword: String(r.keyword ?? ''),
          position: num(desktop.position) ?? num(mobile.position),
          previous: num(desktop.previousPosition) ?? num(mobile.previousPosition),
          url: str(desktop.rankingUrl) ?? str(mobile.rankingUrl),
        };
      });
    }
  } catch (err) {
    overview.rankingsMessage = err instanceof Error ? err.message : 'Keyword rankings could not be loaded.';
  }

  cache = { at: Date.now(), value: overview };
  return overview;
}
