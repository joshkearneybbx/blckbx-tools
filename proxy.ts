import { NextResponse, type NextRequest } from 'next/server';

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
