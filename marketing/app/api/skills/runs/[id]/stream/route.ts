import { getRun, loadRun, type RunEvent } from '@/lib/skillRunner';

export const dynamic = 'force-dynamic';

/** Server-sent events: replays the transcript, then streams live. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const live = getRun(id);
  const stored = live ? null : await loadRun(id);
  if (!live && !stored) return Response.json({ error: 'Run not found' }, { status: 404 });

  const encoder = new TextEncoder();
  const send = (e: RunEvent) => `data: ${JSON.stringify(e)}\n\n`;
  // Set inside start(); kept in this closure (start runs while the stream is still being built).
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const initial = live ? live.events : stored!.events;
      for (const e of initial) controller.enqueue(encoder.encode(send(e)));

      if (!live || live.status !== 'running') {
        controller.enqueue(encoder.encode(send({ type: 'status', status: (live?.status ?? stored!.status) as 'completed' })));
        controller.close();
        return;
      }

      let closed = false;
      const finish = () => {
        if (closed) return;
        closed = true;
        cleanup();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      const listener = (e: RunEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(send(e)));
        } catch {
          finish(); // client went away
          return;
        }
        if (e.type === 'status' && e.status !== 'running') finish();
      };
      live.listeners.add(listener);

      // Keep-alive for proxies.
      const ping = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          finish();
        }
      }, 15_000);

      cleanup = () => {
        clearInterval(ping);
        live.listeners.delete(listener);
      };
      request.signal.addEventListener('abort', finish);
    },
    cancel() {
      cleanup();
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
