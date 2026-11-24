import { afterEach, describe, expect, it, vi } from 'vitest';


afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.OPENSEO_API_KEY;
});

describe('OpenSEO client', () => {
  it('refuses tools outside the free read-only allowlist', async () => {
    process.env.OPENSEO_API_KEY = 'oseo_test';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { callOpenSeoTool } = await import('@/lib/openseo');
    // run_site_audit would spend crawl capacity; research tools would spend credits.
    await expect(callOpenSeoTool('run_site_audit' as never)).rejects.toThrow(/allowlist/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the API key server-side and reads structured results', async () => {
    process.env.OPENSEO_API_KEY = 'oseo_test';
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer oseo_test');
      const result = body.method === 'tools/call'
        ? { content: [{ type: 'text', text: 'ok' }], structuredContent: { projects: [{ id: 'p1' }] } }
        : { protocolVersion: '2025-06-18' };
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }), { headers: { 'content-type': 'application/json' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { callOpenSeoTool } = await import('@/lib/openseo');
    expect(await callOpenSeoTool('list_projects')).toEqual({ projects: [{ id: 'p1' }] });
  });

  it('reports not connected without calling OpenSEO when no key is set', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { getOpenSeoOverview } = await import('@/lib/openseo');
    const overview = await getOpenSeoOverview();
    expect(overview.connected).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('groups audit issues by page path and drops info rows from the top list', async () => {
    const { shapeAudit } = await import('@/lib/openseo');
    const audit = shapeAudit({
      summary: [{ title: 'Missing title', severity: 'critical', count: 1 }],
      issues: [
        { severity: 'critical', title: 'Missing title', url: 'https://blckbx.co.uk/a/', howToFix: 'Add one' },
        { severity: 'info', title: 'Note', url: 'https://blckbx.co.uk/a' },
      ],
    });
    expect(audit.byPath['/a']).toEqual({ critical: 1, warning: 0, info: 1 });
    expect(audit.topIssues).toHaveLength(1);
  });
});
