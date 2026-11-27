import { afterEach, describe, expect, it, vi } from 'vitest';
import { compared, getMarketingPeriod, parsePeriodKey } from '@/lib/marketing/period';
import {
  countSignups,
  linkLabelsFromHtml,
  normaliseCampaign,
  parseCsv,
  shortUrl,
  type RawCampaign,
} from '@/lib/brevo';
import { buildSummaryQuery, prettyScope } from '@/lib/blckbook';
import { bearerToken, clearAuthCacheForTests, hasMarketingAccess, verifyToolsToken } from '@/lib/marketing/auth';

const NOW = Date.UTC(2026, 10, 24, 15, 0); // 24 Nov 2026

describe('marketing periods', () => {
  it('defaults unknown keys to the last 30 days', () => {
    expect(parsePeriodKey('nonsense')).toBe('since_launch');
    expect(parsePeriodKey(null)).toBe('since_launch');
  });

  it('last 30 days compares with the 30 days before', () => {
    const p = getMarketingPeriod('30d', NOW);
    expect(p.current).toEqual({ start: '2026-10-26', end: '2026-11-24' });
    expect(p.previous).toEqual({ start: '2026-09-26', end: '2026-10-25' });
  });

  it('this month compares with the same days last month', () => {
    const p = getMarketingPeriod('this_month', NOW);
    expect(p.label).toBe('November so far');
    expect(p.current).toEqual({ start: '2026-11-01', end: '2026-11-24' });
    expect(p.previous).toEqual({ start: '2026-10-01', end: '2026-10-24' });
  });

  it('this month caps the comparison at the shorter month', () => {
    const p = getMarketingPeriod('this_month', Date.UTC(2026, 2, 31)); // 31 March
    expect(p.previous).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  });

  it('last month is a full calendar month, including across New Year', () => {
    const p = getMarketingPeriod('last_month', Date.UTC(2027, 0, 10));
    expect(p.label).toBe('December 2026');
    expect(p.current).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(p.previous).toEqual({ start: '2026-11-01', end: '2026-11-30' });
  });

  it('does not invent a percentage when there is nothing to compare', () => {
    expect(compared(5, 0).change).toBeNull();
    expect(compared(null, 3).change).toBeNull();
    expect(compared(12, 10).change).toBeCloseTo(0.2);
  });
});

describe('Brevo campaign report', () => {
  const html = `
    <a href="https://blckbx.co.uk/join/" style="x"><span>Become a member</span></a>
    <a href='https://blckbx.co.uk/blog/gifts/'><img src="a.png" alt="Gift guide"></a>
    <a href="https://blckbx.co.uk/x?a=1&amp;b=2">Read &amp; more</a>
    <a href="{{ unsubscribe }}">Unsubscribe</a>`;

  it('reads button text and image alt text for each link', () => {
    const labels = linkLabelsFromHtml(html);
    expect(labels.get('https://blckbx.co.uk/join/')).toBe('Become a member');
    expect(labels.get('https://blckbx.co.uk/blog/gifts/')).toBe('Image: Gift guide');
    expect(labels.get('https://blckbx.co.uk/x?a=1&b=2')).toBe('Read & more');
  });

  it('works out rates, ranks links and drops the unsubscribe link', () => {
    const raw: RawCampaign = {
      id: 7,
      name: 'November newsletter',
      subject: 'Your November edit',
      sentDate: '2026-11-20T09:00:00Z',
      htmlContent: html,
      statistics: {
        globalStats: { sent: 0, delivered: 0 },
        campaignStats: [
          { listId: 2, sent: 600, delivered: 590, uniqueViews: 300, uniqueClicks: 40, clickers: 61, unsubscriptions: 3, hardBounces: 4, softBounces: 6 },
          { listId: 9, sent: 400, delivered: 400, uniqueViews: 200, uniqueClicks: 20, clickers: 25, unsubscriptions: 2 },
        ],
        linksStats: {
          'https://blckbx.co.uk/join/': 30,
          'https://blckbx.co.uk/blog/gifts/': { nbClick: 45 },
          '{{ unsubscribe }}': 5,
          'https://elsewhere.com/page/': 0,
        },
      },
    };
    const r = normaliseCampaign(raw, new Map([[2, 'Newsletter'], [9, 'Members']]));
    expect(r.delivered).toBe(990); // globalStats was empty, so per-list rows are summed
    expect(r.uniqueOpens).toBe(500);
    expect(r.openRate).toBeCloseTo(500 / 990);
    expect(r.uniqueClickers).toBe(60);
    expect(r.totalClicks).toBe(86);
    expect(r.clickToOpenRate).toBeCloseTo(60 / 500);
    expect(r.unsubscribes).toBe(5);
    expect(r.bounces).toBe(10);
    expect(r.links.map((l) => l.label)).toEqual(['Image: Gift guide', 'Become a member']);
    expect(r.byList[0]).toMatchObject({ listName: 'Newsletter', unsubscribes: 3 });
  });

  it('shortens URLs for links without text', () => {
    expect(shortUrl('https://www.blckbx.co.uk/join/?utm_source=x')).toBe('blckbx.co.uk/join');
  });

  it('parses Brevo CSV exports with quotes and semicolons', () => {
    const rows = parseCsv('EMAIL;FIRSTNAME;LASTNAME\r\n"a@x.com";"Ann";"Lee"\r\nb@y.com;"Bo; Jr";\r\n');
    expect(rows).toEqual([
      { EMAIL: 'a@x.com', FIRSTNAME: 'Ann', LASTNAME: 'Lee' },
      { EMAIL: 'b@y.com', FIRSTNAME: 'Bo; Jr', LASTNAME: '' },
    ]);
  });

  it('counts new contacts per window and per list', () => {
    const cur = { start: '2026-11-01', end: '2026-11-24' };
    const prev = { start: '2026-10-01', end: '2026-10-24' };
    const r = countSignups(
      [
        { createdAt: '2026-11-03T10:00:00Z', listIds: [2] },
        { createdAt: '2026-11-20T10:00:00Z', listIds: [2, 9] },
        { createdAt: '2026-10-05T10:00:00Z', listIds: [] },
        { createdAt: '2026-10-28T10:00:00Z', listIds: [2] }, // between the windows
      ],
      cur,
      prev,
      new Map([[2, 'Newsletter'], [9, 'Members']])
    );
    expect(r.current).toBe(2);
    expect(r.previous).toBe(1);
    expect(r.byList.find((l) => l.listName === 'Newsletter')).toMatchObject({ current: 2, previous: 0 });
    expect(r.byList.find((l) => l.listName === 'Not on a list')).toMatchObject({ current: 0, previous: 1 });
  });
});

describe('BlckBook queries', () => {
  it('uses bound values for dates and hosts, never inline text', () => {
    const q = buildSummaryQuery();
    expect(q).toContain('{cs}');
    expect(q).toContain('{hosts}');
    expect(q).not.toMatch(/20\d\d-\d\d-\d\d/);
    // Returning members re-verifying are not new sign-ups.
    expect(q).toContain("properties.source != 'existing_verification'");
  });

  it('turns shelf keys into readable names', () => {
    expect(prettyScope('person-who-has-everything')).toBe('Person who has everything');
  });
});

describe('blckbx-tools sign-in check', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearAuthCacheForTests();
    delete process.env.TOOLS_POCKETBASE_URL;
  });

  it('accepts marketing or all, nothing else', () => {
    expect(hasMarketingAccess(['marketing'])).toBe(true);
    expect(hasMarketingAccess(['all'])).toBe(true);
    expect(hasMarketingAccess(['meals'])).toBe(false);
    expect(hasMarketingAccess('marketing')).toBe(false);
  });

  it('reads the bearer token', () => {
    expect(bearerToken('Bearer abc.def')).toBe('abc.def');
    expect(bearerToken(null)).toBeNull();
  });

  it('asks PocketBase and caches the answer', async () => {
    process.env.TOOLS_POCKETBASE_URL = 'https://tools.example/';
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://tools.example/api/collections/users/auth-refresh');
      expect((init?.headers as Record<string, string>).Authorization).toBe('tok');
      return Response.json({ token: 'new', record: { id: 'u1', email: 'a@blckbx.co.uk', allowed_tools: ['marketing'] } });
    });
    vi.stubGlobal('fetch', fetchMock);
    expect(await verifyToolsToken('tok')).toMatchObject({ ok: true, userId: 'u1' });
    expect(await verifyToolsToken('tok')).toMatchObject({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refuses users without marketing access and expired tokens', async () => {
    process.env.TOOLS_POCKETBASE_URL = 'https://tools.example';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_u: unknown, init?: RequestInit) => {
        const t = (init?.headers as Record<string, string>).Authorization;
        return t === 'expired'
          ? new Response('{}', { status: 401 })
          : Response.json({ record: { id: 'u2', allowed_tools: ['meals'] } });
      })
    );
    expect(await verifyToolsToken('t2')).toMatchObject({ ok: false, status: 403 });
    expect(await verifyToolsToken('expired')).toMatchObject({ ok: false, status: 401 });
    expect(await verifyToolsToken(null)).toMatchObject({ ok: false, status: 401 });
  });

  it('does not cache PocketBase outages', async () => {
    process.env.TOOLS_POCKETBASE_URL = 'https://tools.example';
    const fetchMock = vi.fn(async () => new Response('down', { status: 502 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await verifyToolsToken('x')).toMatchObject({ ok: false, status: 503 });
    await verifyToolsToken('x');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('BlckBook load failures', () => {
  it('counts only real failures, not guide edits or sign-in prompts', async () => {
    const { buildSummaryQuery, LOAD_FAILURE } = await import('@/lib/blckbook');
    expect(LOAD_FAILURE).toContain("NOT IN ('guide_changed', 'registration_required'");
    expect(buildSummaryQuery()).toContain(LOAD_FAILURE);
  });
});

describe('website channels and labels', () => {
  it('treats PostHog direct and our own site as Direct, and Brevo links as Email', async () => {
    const { channelMultiIfHogQL } = await import('@/lib/classify');
    const sql = channelMultiIfHogQL({
      aiReferrerDomains: ['chatgpt.com'],
      searchEngineDomains: ['google.'],
      socialDomains: ['linkedin.com'],
      ownHosts: ['blckbx.co.uk'],
      props: { referringDomain: 'properties.$session_entry_referring_domain' },
    });
    expect(sql).toContain("IN ('$direct', 'blckbx.co.uk')");
    expect(sql).toContain('properties.$session_entry_referring_domain');
    expect(sql).toContain("'sendibt'");
    expect(sql).not.toContain('properties.$referring_domain,');
  });

  it('turns a blog path into a readable title when a page sent none', async () => {
    const { prettySlug } = await import('@/lib/marketing/website');
    expect(prettySlug('/blog/27-life-admin-tasks/')).toBe('27 life admin tasks');
    expect(prettySlug('/')).toBeNull();
  });

  it('matches the live sign-up pages', async () => {
    const { websiteConfig } = await import('@/lib/marketing/website');
    const c = websiteConfig();
    const paid = new RegExp(c.paidPathPattern);
    expect(['/payment-successful/', '/pwc/payment-successful', '/default/payment-successful'].every((p) => paid.test(p))).toBe(true);
    expect(paid.test('/blog/payment-successful-tips/')).toBe(false);
    const enquiry = new RegExp(c.enquiryPathPattern);
    expect(enquiry.test('/thank-you/') && enquiry.test('/home/thank-you/')).toBe(true);
    expect(new RegExp(c.joinPathPattern).test('/join/')).toBe(true);
  });
});

describe('new website launch', () => {
  const at = '2026-11-27T16:00:00.000Z';
  it('labels periods before launch as the old site', async () => {
    const { launchWindow } = await import('@/lib/marketing/launch');
    expect(launchWindow({ start: '2026-10-01', end: '2026-10-31' }, { start: '2026-09-01', end: '2026-09-30' }, at)).toEqual({ state: 'before' });
  });
  it('starts a period that spans launch at the launch moment, without comparison', async () => {
    const { launchWindow } = await import('@/lib/marketing/launch');
    expect(launchWindow({ start: '2026-11-01', end: '2026-11-27' }, { start: '2026-10-01', end: '2026-10-27' }, at)).toEqual({
      state: 'trimmed',
      start: '2026-11-27 16:00:00',
      compare: false,
    });
  });
  it('compares only when the earlier period is also the new site', async () => {
    const { launchWindow } = await import('@/lib/marketing/launch');
    expect(launchWindow({ start: '2026-12-08', end: '2026-12-14' }, { start: '2026-12-01', end: '2026-12-07' }, at)).toMatchObject({ state: 'after', compare: true });
    expect(launchWindow({ start: '2026-11-30', end: '2026-12-06' }, { start: '2026-11-23', end: '2026-11-29' }, at)).toMatchObject({ state: 'after', compare: false });
  });
  it('says the launch time in UK words', async () => {
    const { launchText } = await import('@/lib/marketing/launch');
    expect(launchText(at)).toBe('4pm on 27 November 2026');
  });
});

describe('Brevo unsubscribe export', () => {
  it('reads the address from the current export format (Email_ID, semicolons)', async () => {
    const { parseCsv } = await import('@/lib/brevo');
    const rows = parseCsv('Campaign ID;Campaign Name;Email_ID;Unsubscribe_Date\n203;Eurostar;a@example.com;2026-11-27\n');
    expect(rows[0].EMAIL_ID).toBe('a@example.com');
  });
});
