import { NextResponse, type NextRequest } from 'next/server';
import { BASE_PATH } from './lib/basePath';
import { getEnv } from './lib/env';
import { bearerToken, verifyToolsToken } from './lib/marketing/auth';
import { SESSION_COOKIE, SESSION_HOURS, signSession, verifySession } from './lib/marketing/session';

/**
 * Who may use the dashboard.
 *
 * Inside BlckBx Tools (TOOLS_POCKETBASE_URL set): every page and API needs the
 * signed session cookie, which /signin obtains from the user's Tools sign-in
 * (see lib/marketing/session.ts). API calls may instead send the Tools token as
 * a Bearer header. Machine callers (SEO change log, nightly job) use their own
 * tokens and are checked by their routes.
 *
 * Otherwise: the optional DASHBOARD_PASSWORD (spec section 6), or open (local).
 *
 * Paths here exclude the /marketing base path (request.nextUrl.pathname).
 */

// One process serves the app, so a per-start secret works when none is set:
// the cookie is simply re-issued from the Tools sign-in after a restart.
const SECRET = process.env.MARKETING_SESSION_SECRET || crypto.randomUUID() + crypto.randomUUID();

const PUBLIC_PATHS = ['/signin', '/api/health', '/brand/'];
/** Called by scripts with their own Bearer tokens (SEO_LOG_TOKEN, CRON_SECRET). */
const MACHINE_PATHS = ['/api/seo-changes', '/api/cron/'];

function startsWithAny(pathname: string, list: string[]): boolean {
  return list.some((p) => (p.endsWith('/') ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`)));
}

function toolsAuthOn(): boolean {
  const { tools } = getEnv();
  return Boolean(tools.pocketbaseUrl) && !tools.authDisabled;
}

async function sessionEndpoint(request: NextRequest): Promise<NextResponse> {
  if (request.method === 'DELETE') {
    const res = NextResponse.json({ ok: true });
    res.cookies.set({ name: SESSION_COOKIE, value: '', path: BASE_PATH, maxAge: 0 });
    return res;
  }
  if (request.method !== 'POST') return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });

  const body = (await request.json().catch(() => ({}))) as { token?: unknown };
  const token = typeof body.token === 'string' ? body.token : null;
  const auth = await verifyToolsToken(token);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    name: SESSION_COOKIE,
    value: await signSession(auth, SECRET),
    path: BASE_PATH,
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https',
    maxAge: SESSION_HOURS * 3600,
  });
  return res;
}

async function toolsGate(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  if (pathname === '/api/session') return sessionEndpoint(request);
  if (startsWithAny(pathname, PUBLIC_PATHS)) return NextResponse.next();

  if (await verifySession(request.cookies.get(SESSION_COOKIE)?.value, SECRET)) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    const token = bearerToken(request.headers.get('authorization'));
    if (token && startsWithAny(pathname, MACHINE_PATHS)) return NextResponse.next();
    if (token) {
      const auth = await verifyToolsToken(token);
      if (auth.ok) return NextResponse.next();
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    return NextResponse.json({ error: 'Please sign in to BlckBx Tools.' }, { status: 401 });
  }

  const url = request.nextUrl.clone();
  url.pathname = '/signin';
  url.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

async function sessionValue(password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Optional simple password (spec section 6), used when the dashboard is not
 * inside Tools. Every page and API except /login and /api/health needs the
 * session cookie (a hash of the password, never the password itself).
 */
async function passwordGate(request: NextRequest, password: string): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const isPublic = pathname === '/login' || pathname.startsWith('/api/login') || startsWithAny(pathname, ['/api/health', '/brand/']);
  if (isPublic) return NextResponse.next();

  const expected = await sessionValue(password);
  if (request.cookies.get('dashboard_session')?.value === expected) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export default async function proxy(request: NextRequest) {
  if (toolsAuthOn()) return toolsGate(request);
  const password = process.env.DASHBOARD_PASSWORD;
  if (password) return passwordGate(request, password);
  return NextResponse.next();
}

export const config = {
  // '/' on its own: with basePath, the pattern below does not match the bare
  // /marketing (the Overview page), which would otherwise skip the sign-in check.
  matcher: ['/', '/((?!_next/static|_next/image|favicon.ico).*)'],
};
