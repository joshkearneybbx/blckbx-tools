/**
 * Session cookie for the dashboard when it runs inside BlckBx Tools.
 *
 * Tools keeps the user's PocketBase sign-in in the browser (localStorage), which
 * the server can't see. /signin sends that token once to /api/session; the proxy
 * checks it with PocketBase (signed in, has the "marketing" tool) and sets this
 * signed cookie, so every page, download and live stream is covered.
 *
 * Value: base64url(JSON {u, e, x}) + "." + base64url(HMAC-SHA256).
 */
export const SESSION_COOKIE = 'mk_session';
export const SESSION_HOURS = 8;

export interface SessionClaims {
  /** PocketBase user id. */
  u: string;
  /** Email, for logs only. */
  e: string | null;
  /** Expiry, ms since epoch. */
  x: number;
}

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(text: string): Uint8Array {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function signSession(
  user: { userId: string; email: string | null },
  secret: string,
  now = Date.now(),
): Promise<string> {
  const claims: SessionClaims = { u: user.userId, e: user.email, x: now + SESSION_HOURS * 3_600_000 };
  const payload = b64url(new TextEncoder().encode(JSON.stringify(claims)));
  return `${payload}.${b64url(await hmac(secret, payload))}`;
}

export async function verifySession(
  value: string | undefined,
  secret: string,
  now = Date.now(),
): Promise<SessionClaims | null> {
  if (!value) return null;
  const [payload, sig, extra] = value.split('.');
  if (!payload || !sig || extra !== undefined) return null;
  try {
    if (!sameBytes(fromB64url(sig), await hmac(secret, payload))) return null;
    const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as SessionClaims;
    if (typeof claims.u !== 'string' || typeof claims.x !== 'number' || claims.x <= now) return null;
    return claims;
  } catch {
    return null;
  }
}

/** Only same-site paths inside the dashboard may be returned to after sign-in. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/';
  return next;
}
