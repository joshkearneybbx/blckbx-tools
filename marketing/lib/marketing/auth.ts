import { getEnv } from '../env';

/**
 * The Marketing section lives in blckbx-tools. Its browser code sends the
 * signed-in user's PocketBase token; we ask PocketBase whether the token is
 * valid (auth-refresh) and whether the user may use the "marketing" tool.
 * Results are cached briefly so each page load does not hit PocketBase.
 */
export type ToolsAuthResult =
  | { ok: true; userId: string; email: string | null }
  | { ok: false; status: 401 | 403 | 503; error: string };

const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; result: ToolsAuthResult }>();

async function tokenKey(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function hasMarketingAccess(allowedTools: unknown): boolean {
  return Array.isArray(allowedTools) && (allowedTools.includes('marketing') || allowedTools.includes('all'));
}

export function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const token = header.replace(/^Bearer\s+/i, '').trim();
  return token || null;
}

export async function verifyToolsToken(token: string | null, now = Date.now()): Promise<ToolsAuthResult> {
  const env = getEnv();
  if (env.tools.authDisabled) return { ok: true, userId: 'local-dev', email: null };
  if (!token) return { ok: false, status: 401, error: 'Please sign in to BlckBx Tools.' };
  if (!env.tools.pocketbaseUrl) {
    return { ok: false, status: 503, error: 'TOOLS_POCKETBASE_URL is not set on the marketing API.' };
  }

  const key = await tokenKey(token);
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_MS) return hit.result;

  let result: ToolsAuthResult;
  try {
    const res = await fetch(`${env.tools.pocketbaseUrl}/api/collections/users/auth-refresh`, {
      method: 'POST',
      headers: { Authorization: token },
      cache: 'no-store',
    });
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      result = { ok: false, status: 401, error: 'Your sign-in has expired. Please sign in again.' };
    } else if (!res.ok) {
      // Don't cache PocketBase outages.
      return { ok: false, status: 503, error: `Could not check your sign-in (PocketBase ${res.status}).` };
    } else {
      const body = (await res.json()) as { record?: { id?: string; email?: string; allowed_tools?: unknown } };
      const record = body.record ?? {};
      result = hasMarketingAccess(record.allowed_tools)
        ? { ok: true, userId: String(record.id ?? ''), email: record.email ?? null }
        : { ok: false, status: 403, error: 'You do not have access to Marketing. Ask an admin to add it.' };
    }
  } catch {
    return { ok: false, status: 503, error: 'Could not reach BlckBx Tools to check your sign-in.' };
  }

  cache.set(key, { at: now, result });
  if (cache.size > 500) {
    for (const [k, v] of cache) if (now - v.at >= CACHE_MS) cache.delete(k);
  }
  return result;
}

export function clearAuthCacheForTests(): void {
  cache.clear();
}
