import 'server-only';
import { BrevoError } from '../brevo';
import { getMarketingPeriod, parseCustomRange, parsePeriodKey, type MarketingPeriod } from './period';

/** Five-minute in-memory cache so page loads do not hammer Brevo/PostHog. Failures are not kept. */
const TTL_MS = 5 * 60_000;
const store = new Map<string, { at: number; value: Promise<unknown> }>();

export function cached<T>(key: string, load: () => Promise<T>, fresh = false): Promise<T> {
  const hit = store.get(key);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.value as Promise<T>;
  const value = load();
  store.set(key, { at: Date.now(), value });
  value.catch(() => store.delete(key));
  return value;
}

/** period=since_launch|last_week|30d|this_month|last_month, or period=custom&from=YYYY-MM-DD&to=YYYY-MM-DD */
export function periodFrom(url: URL): MarketingPeriod {
  const key = parsePeriodKey(url.searchParams.get('period'));
  const custom = key === 'custom' ? parseCustomRange(url.searchParams.get('from'), url.searchParams.get('to')) : null;
  return getMarketingPeriod(key, Date.now(), custom);
}

/** Plain-English failure; the technical detail goes to the server log only. */
export function failure(source: string, err: unknown): Response {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[marketing:${source}]`, message);
  const friendly = err instanceof BrevoError ? message : `We couldn't load ${source} just now. Try again shortly.`;
  const status = err instanceof BrevoError && err.status === 503 ? 503 : 502;
  return Response.json({ error: friendly }, { status });
}
