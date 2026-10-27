import { getRun, loadRun, type RunEvent } from '@/lib/skillRunner';

export const dynamic = 'force-dynamic';

/** Server-sent events: replays the transcript, then streams live. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const live = getRun(id);
  const stored = live ? null : await loadRun(id);
  if (!live && !stored) return Response.json({ error: 'Run not found' }, { status: 404 });

  const encoder = new TextEncoder();
  const send = (e: RunEvent) => `data: ${JSON.stringify(e)}\n\n`;

  const stream = new ReadableStream({
    start(controller) {
      const initial = live ? live.events : stored!.events;
      for (const e of initial) controller.enqueue(encoder.encode(send(e)));

      if (!live || live.status !== 'running') {
        controller.enqueue(encoder.encode(send({ type: 'status', status: (live?.status ?? stored!.status) as 'completed' })));
        controller.close();
        return;
      }

      const listener = (e: RunEvent) => {
        try {
          controller.enqueue(encoder.encode(send(e)));
          if (e.type === 'status' && e.status !== 'running') controller.close();
        } catch {
          /* client went away */
        }
      };
      live.listeners.add(listener);

      // keep-alive for proxies
      const ping = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(ping);
        }
      }, 15_000);

      // cleanup when the client disconnects
      // (ReadableStream cancel is invoked by the runtime)
      const cleanup = () => {
        clearInterval(ping);
        live.listeners.delete(listener);
      };
      (stream as unknown as { __cleanup?: () => void }).__cleanup = cleanup;
    },
    cancel() {
      const c = (stream as unknown as { __cleanup?: () => void }).__cleanup;
      c?.();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
