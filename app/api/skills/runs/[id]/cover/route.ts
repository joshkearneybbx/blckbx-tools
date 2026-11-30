import { UnsplashError, chooseRealPhoto } from '@/lib/blog/unsplash';
import { getRunCover, loadRun, setRunCover } from '@/lib/skillRunner';

export const dynamic = 'force-dynamic';

const sameOrigin = (r: Request) => {
  const site = r.headers.get('sec-fetch-site');
  return !site || site === 'same-origin';
};

/** The draft's chosen real photo, if any. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return Response.json({ cover: await getRunCover(id) });
}

/** Choose a real Unsplash photo as the draft's cover. Body: { photoId, chosenBy? } */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return Response.json({ error: 'Not allowed.' }, { status: 403 });
  const { id } = await context.params;
  if (!(await loadRun(id))) return Response.json({ error: 'Draft not found.' }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { photoId?: unknown; chosenBy?: unknown } | null;
  if (typeof body?.photoId !== 'string') return Response.json({ error: 'Choose a photo first.' }, { status: 400 });
  try {
    const photo = await chooseRealPhoto(body.photoId);
    const chosenBy = typeof body.chosenBy === 'string' && body.chosenBy.trim() ? body.chosenBy.trim().slice(0, 60) : 'anonymous';
    const cover = { source: 'unsplash' as const, photo, chosenBy, chosenAt: new Date().toISOString() };
    if (!(await setRunCover(id, cover))) return Response.json({ error: "The draft couldn't be saved. Try again shortly." }, { status: 503 });
    return Response.json({ cover });
  } catch (err) {
    const message = err instanceof UnsplashError ? err.message : "That photo couldn't be chosen just now. Try again shortly.";
    if (!(err instanceof UnsplashError)) console.error('[cover]', err);
    return Response.json({ error: message }, { status: 502 });
  }
}

/** Remove the chosen real photo (the AI photo, if any, is used again). */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return Response.json({ error: 'Not allowed.' }, { status: 403 });
  const { id } = await context.params;
  await setRunCover(id, null);
  return Response.json({ cover: null });
}
