import { describe, expect, it } from 'vitest';
import { BASE_PATH, withBase } from '@/lib/basePath';
import { SESSION_HOURS, safeNext, signSession, verifySession } from '@/lib/marketing/session';

describe('withBase', () => {
  it('prefixes site paths once', () => {
    expect(BASE_PATH).toBe('/marketing');
    expect(withBase('/api/health')).toBe('/marketing/api/health');
    expect(withBase('/marketing/api/health')).toBe('/marketing/api/health');
    expect(withBase('/marketing')).toBe('/marketing');
  });
  it('leaves other addresses alone', () => {
    expect(withBase('https://example.com/a')).toBe('https://example.com/a');
    expect(withBase('//evil.example')).toBe('//evil.example');
    expect(withBase('?run=1')).toBe('?run=1');
  });
});

describe('session cookie', () => {
  const user = { userId: 'u1', email: 'a@b.co' };
  const now = Date.UTC(2026, 11, 2, 12);

  it('round-trips and expires', async () => {
    const value = await signSession(user, 'secret', now);
    expect(await verifySession(value, 'secret', now + 1000)).toMatchObject({ u: 'u1', e: 'a@b.co' });
    expect(await verifySession(value, 'secret', now + SESSION_HOURS * 3_600_000 + 1)).toBeNull();
  });

  it('rejects a wrong secret, tampering and junk', async () => {
    const value = await signSession(user, 'secret', now);
    expect(await verifySession(value, 'other', now)).toBeNull();
    const [payload, sig] = value.split('.');
    const forged = Buffer.from(JSON.stringify({ u: 'admin', e: null, x: now + 1e9 })).toString('base64url');
    expect(await verifySession(`${forged}.${sig}`, 'secret', now)).toBeNull();
    expect(await verifySession(`${payload}.${sig}.x`, 'secret', now)).toBeNull();
    expect(await verifySession('not-a-cookie', 'secret', now)).toBeNull();
    expect(await verifySession(undefined, 'secret', now)).toBeNull();
  });
});

describe('safeNext', () => {
  it('only returns to paths on this site', () => {
    expect(safeNext('/blog?run=1')).toBe('/blog?run=1');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('/\\evil.example')).toBe('/');
    expect(safeNext(null)).toBe('/');
  });
});
