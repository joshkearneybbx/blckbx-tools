import 'server-only';
import { cookies } from 'next/headers';
import { bearerToken, verifyToolsToken } from '../marketing/auth';
import { SESSION_COOKIE, verifySession } from '../marketing/session';

/**
 * The signed-in person's email, for "saved by". Every request here has already passed the
 * marketing sign-in check in proxy.ts; this only reads who it was. Null when the dashboard runs
 * without BlckBx Tools sign-in (local development or the simple password).
 */
export async function signedInEmail(request: Request): Promise<string | null> {
  const secret = process.env.MARKETING_SESSION_SECRET;
  if (secret) {
    const claims = await verifySession((await cookies()).get(SESSION_COOKIE)?.value, secret);
    if (claims?.e) return claims.e;
  }
  const token = bearerToken(request.headers.get('authorization'));
  if (token) {
    const auth = await verifyToolsToken(token);
    if (auth.ok && auth.email) return auth.email;
  }
  return null;
}

/** Who to record: the signed-in email, else the name typed on the page. */
export async function savedBy(request: Request, typedName: unknown): Promise<string> {
  const email = await signedInEmail(request);
  if (email) return email;
  const name = typeof typedName === 'string' ? typedName.trim().slice(0, 60) : '';
  return name || 'Someone on the team';
}
