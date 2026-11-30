import { searchRealPhotos, UnsplashError, unsplashConfigured } from '@/lib/blog/unsplash';
import { cached } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

/** Ten real landscape photos from Unsplash for a search. */
export async function GET(request: Request) {
  if (!unsplashConfigured()) return Response.json({ configured: false, photos: [] });
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
  if (!q) return Response.json({ configured: true, photos: [] });
  try {
    const photos = await cached(`unsplash:${q.toLowerCase()}`, () => searchRealPhotos(q));
    return Response.json({ configured: true, photos });
  } catch (err) {
    const message = err instanceof UnsplashError ? err.message : "Photos couldn't be loaded just now. Try again shortly.";
    if (!(err instanceof UnsplashError)) console.error('[unsplash]', err);
    return Response.json({ error: message }, { status: 502 });
  }
}
