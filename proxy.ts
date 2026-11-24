import { NextResponse, type NextRequest } from 'next/server';
import { getEnv } from './lib/env';
import { bearerToken, verifyToolsToken } from './lib/marketing/auth';

const CORS_BASE = {
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '600',
  Vary: 'Origin',
};

function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin') ?? '';
  const allowed = getEnv().tools.origins.includes(origin);
  return allowed ? { ...CORS_BASE, 'Access-Control-Allow-Origin': origin } : { ...CORS_BASE };
}

/**
 * /api/marketing/* is called by the Marketing section in blckbx-tools, from
 * another origin, with the user's PocketBase token. It does not use the
 * dashboard password cookie.
 */
async function marketingApi(request: NextRequest): Promise<NextResponse> {
  const headers = corsHeaders(request);
  if (request.method === 'OPTIONS') return new NextResponse(null, { status: 204, headers });
  const auth = await verifyToolsToken(bearerToken(request.headers.get('authorization')));
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  const response = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
  return response;
}

async function sessionValue(password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Optional simple password (spec section 6). When DASHBOARD_PASSWORD is set,
 * every page and API except /login and /api/health needs the session cookie
 * (a hash of the password — never the password itself). When it is unset
 * (e.g. behind Cloudflare Zero Trust), this passes through.
 */
export default async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/marketing/')) return marketingApi(request);

  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return NextResponse.next();

  const { pathname } = request.nextUrl;
  const isPublic =
    pathname === '/login' ||
    pathname.startsWith('/api/login') ||
    pathname.startsWith('/api/health') ||
    pathname.startsWith('/_next');
  if (isPublic) {
    return NextResponse.next();
  }

  const expected = await sessionValue(password);
  const authed = request.cookies.get('dashboard_session')?.value === expected;
  if (authed) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
