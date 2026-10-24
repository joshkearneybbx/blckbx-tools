import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return NextResponse.json({ ok: true });

  const body = await request.json().catch(() => null);
  if (!body || body.password !== password) {
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  }
  const value = createHash('sha256').update(password).digest('hex');
  const jar = await cookies();
  jar.set('dashboard_session', value, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return NextResponse.json({ ok: true });
}
