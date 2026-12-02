import { startRun, listRuns, markInterruptedRuns } from '@/lib/skillRunner';

export const dynamic = 'force-dynamic';

/** Run history (spec 13.3). */
export async function GET() {
  await markInterruptedRuns();
  const runs = await listRuns(25);
  return Response.json({
    runs: runs.map((r) => ({
      id: r.id,
      skillId: r.skillId,
      requestedBy: r.requestedBy,
      status: r.status,
      inputs: r.inputs,
      error: r.error,
      startedAt: r.startedAt,
      finishedAt: r.finishedAt,
      stats: r.stats,
      outputPreview: (r.output ?? '').slice(0, 160),
    })),
  });
}

/** Start a skill run. Returns immediately; stream it via /stream. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body?.skillId) return Response.json({ error: 'skillId required' }, { status: 400 });
  const requestedBy = typeof body.requestedBy === 'string' && body.requestedBy.trim() ? body.requestedBy.trim().slice(0, 60) : 'anonymous';
  try {
    const { id } = await startRun(body.skillId, (body.inputs ?? {}) as Record<string, unknown>, requestedBy);
    return Response.json({ id }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const status = /limit/i.test(msg) ? 429 : /Unknown skill/i.test(msg) ? 404 : 500;
    return Response.json({ error: msg }, { status });
  }
}
