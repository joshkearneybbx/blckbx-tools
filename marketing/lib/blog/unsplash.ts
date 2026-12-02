import 'server-only';

/**
 * Real cover photos from Unsplash. Follows the API guidelines: images are shown from Unsplash's own
 * addresses, the photographer and Unsplash are credited with links, and choosing a photo triggers
 * its download endpoint.
 */
const API = 'https://api.unsplash.com';
const UTM = 'utm_source=blckbx_marketing_dashboard&utm_medium=referral';

export interface RealPhoto {
  id: string;
  /** About 400px wide, for the picker. */
  thumb: string;
  /** About 1080px wide, for showing the choice. */
  preview: string;
  /** Large JPEG for the website (2400px wide). */
  full: string;
  alt: string;
  width: number;
  height: number;
  author: string;
  authorUrl: string;
  photoUrl: string;
}

interface RawPhoto {
  id: string;
  width: number;
  height: number;
  alt_description?: string | null;
  description?: string | null;
  urls: { raw: string; regular: string; small: string };
  links: { html: string; download_location: string };
  user: { name: string; links: { html: string } };
}

export class UnsplashError extends Error {}

export function unsplashConfigured(): boolean {
  return Boolean(process.env.UNSPLASH_ACCESS_KEY?.trim());
}

async function unsplash<T>(path: string): Promise<T> {
  const key = process.env.UNSPLASH_ACCESS_KEY?.trim();
  if (!key) throw new UnsplashError("Real photos aren't set up yet. Ask the tech team to add the Unsplash key.");
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' },
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });
  if (res.status === 401) throw new UnsplashError("Unsplash didn't accept the dashboard's key. Ask the tech team to check it.");
  if (res.status === 403 || res.status === 429) throw new UnsplashError('Too many photo searches this hour. Try again in a little while.');
  if (!res.ok) throw new UnsplashError("Unsplash couldn't be reached just now. Try again shortly.");
  return (await res.json()) as T;
}

const withParams = (url: string, params: string) => `${url}${url.includes('?') ? '&' : '?'}${params}`;

/** Unsplash's answer in the shape the dashboard uses. Pure, for tests. */
export function toRealPhoto(p: RawPhoto): RealPhoto {
  const text = (p.alt_description || p.description || '').trim();
  return {
    id: p.id,
    thumb: p.urls.small,
    preview: p.urls.regular,
    full: withParams(p.urls.raw, 'w=2400&fm=jpg&q=85&fit=max'),
    alt: text ? text.charAt(0).toUpperCase() + text.slice(1) : '',
    width: p.width,
    height: p.height,
    author: p.user.name,
    authorUrl: withParams(p.user.links.html, UTM),
    photoUrl: withParams(p.links.html, UTM),
  };
}

/** Ten landscape photos for a search. */
export async function searchRealPhotos(query: string): Promise<RealPhoto[]> {
  const q = encodeURIComponent(query.trim().slice(0, 100));
  const d = await unsplash<{ results: RawPhoto[] }>(`/search/photos?query=${q}&per_page=10&orientation=landscape&content_filter=high`);
  return d.results.map(toRealPhoto);
}

/** Looks the photo up again (never trusting the browser's copy) and records the download, as Unsplash requires. */
export async function chooseRealPhoto(id: string): Promise<RealPhoto> {
  if (!/^[A-Za-z0-9_-]{5,40}$/.test(id)) throw new UnsplashError('That photo could not be found.');
  const raw = await unsplash<RawPhoto>(`/photos/${id}`);
  const dl = new URL(raw.links.download_location);
  await unsplash(`${dl.pathname}${dl.search}`).catch(() => undefined);
  return toRealPhoto(raw);
}
