import { buildHandover, coverFrom, describeWagtailResponse } from '@/lib/blog/handover';
import { BLOG_IMAGE_MODEL } from '@/lib/blog/images';
import { loadRun, type RunEvent } from '@/lib/skillRunner';

export const dynamic = 'force-dynamic';

/** Where the website's blog-creator endpoint lives, or null until the tech team sets it up. */
function wagtail() {
  const base = process.env.WAGTAIL_BLOG_CREATOR_URL?.replace(/\/+$/, '');
  const token = process.env.BLOG_CREATOR_TOKEN;
  if (!base || !token) return null;
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  // Only needed if the website's endpoint is itself behind Cloudflare Access (handover spec, decision 5).
  if (process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET) {
    headers['CF-Access-Client-Id'] = process.env.CF_ACCESS_CLIENT_ID;
    headers['CF-Access-Client-Secret'] = process.env.CF_ACCESS_CLIENT_SECRET;
  }
  return { url: (id: string) => `${base}/api/blog-creator/drafts/${id ? `${encodeURIComponent(id)}/` : ''}`, headers };
}

function toolCalls(events: RunEvent[]) {
  const calls: { toolName: string; args?: unknown; output?: string }[] = [];
  for (const e of events) {
    if (e.type === 'tool_start') calls.push({ toolName: e.toolName, args: e.args });
    if (e.type === 'tool_end') {
      const open = [...calls].reverse().find((c) => c.toolName === e.toolName && c.output === undefined);
      if (open) open.output = e.output ?? '';
    }
  }
  return calls;
}

async function draftFor(id: string) {
  const run = await loadRun(id);
  if (!run) return { error: Response.json({ error: 'Draft not found.' }, { status: 404 }) };
  // Completed runs stay in memory for a while, so check the status, not whether it is still loaded.
  if (run.status === 'running' || !run.output) return { error: Response.json({ error: 'Wait until the writer has finished.' }, { status: 409 }) };
  // A chosen real photo wins over the AI one.
  const real = run.cover?.photo;
  const cover = real
    ? { url: real.full, alt: real.alt, prompt: '', credit: `Photo by ${real.author} on Unsplash (${real.photoUrl})` }
    : coverFrom(toolCalls(run.events));
  const generator = real ? `Unsplash: photo by ${real.author}` : `fal ${BLOG_IMAGE_MODEL}`;
  return { result: buildHandover(run.id, run.output, cover, generator) };
}

/** Whether this draft can be sent, and where it is in the website editor if it was sent before. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const w = wagtail();
  const d = await draftFor(id);
  if (d.error) return d.error;
  const base = { configured: Boolean(w), ready: d.result.ok, problems: d.result.ok ? [] : d.result.problems };
  if (!w) return Response.json(base);
  try {
    const res = await fetch(w.url(id), { headers: w.headers, signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) return Response.json({ ...base, state: 'not_sent' });
    if (!res.ok) return Response.json({ ...base, state: 'unknown' });
    const s = (await res.json()) as { state?: string; edit_url?: string };
    return Response.json({ ...base, state: s.state ?? 'unknown', editUrl: s.edit_url ?? null });
  } catch {
    return Response.json({ ...base, state: 'unknown' });
  }
}

/** Sends the draft to the website editor as an unpublished page (never publishes). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return Response.json({ error: 'Not allowed.' }, { status: 403 });
  const { id } = await context.params;
  const w = wagtail();
  if (!w) return Response.json({ error: "Sending to the website isn't set up yet. Ask the tech team." }, { status: 503 });
  const d = await draftFor(id);
  if (d.error) return d.error;
  if (!d.result.ok) return Response.json({ error: d.result.problems.join(' ') }, { status: 400 });
  try {
    const res = await fetch(w.url(''), { method: 'POST', headers: w.headers, body: JSON.stringify(d.result.payload), signal: AbortSignal.timeout(60_000) });
    const body = (await res.json().catch(() => ({}))) as { edit_url?: string; detail?: string };
    if (!res.ok && res.status !== 409) console.error('[wagtail handover]', res.status, String(body.detail ?? '').slice(0, 300));
    const said = describeWagtailResponse(res.status);
    return Response.json({ ...said, editUrl: body.edit_url ?? null }, { status: said.ok ? 200 : res.status === 409 ? 409 : 502 });
  } catch (err) {
    console.error('[wagtail handover]', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, message: describeWagtailResponse(0).message }, { status: 502 });
  }
}
