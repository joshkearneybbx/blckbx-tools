import { continueRun, getRun, loadRun, messageRun } from '@/lib/skillRunner';

export const dynamic = 'force-dynamic';

/**
 * Send input to a run: steers it mid-run, continues it when idle, or reopens
 * a past run's saved session when it is no longer in memory.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return Response.json({ error: 'text required' }, { status: 400 });

  try {
    const live = getRun(id);
    if (live && live.status === 'running') {
      await messageRun(id, text); // steer the live run
      return Response.json({ id });
    }
    const stored = await loadRun(id);
    if (!stored?.sessionPath) return Response.json({ error: 'Run has no saved session to continue' }, { status: 409 });
    const { id: newId } = await continueRun(stored.sessionPath, stored.skillId, stored.requestedBy, stored.inputs);
    await messageRun(newId, text);
    return Response.json({ id: newId, continuedFrom: id }, { status: 201 });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}
