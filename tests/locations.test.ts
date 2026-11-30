import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  for (const k of ['MOCK_POSTHOG', 'MOCK_DATA', 'POSTHOG_PROJECT_ID', 'POSTHOG_PERSONAL_API_KEY', 'POSTHOG_MARKETING_SITE_CONFIRMED']) delete process.env[k];
});

describe('bot filtering', () => {
  it('keeps real visitors when properties are missing (NULL-safe)', async () => {
    const { BOT_FILTER_SQL } = await import('@/lib/posthog');
    // A plain NOT IN on a missing property would silently drop every visitor.
    expect(BOT_FILTER_SQL).toContain("coalesce(properties.$lib, 'web')");
    expect(BOT_FILTER_SQL).toContain('coalesce(properties.$virt_is_bot, false)');
    expect(BOT_FILTER_SQL).not.toMatch(/properties\.\$lib\s+NOT IN/);
  });

  it('excludes the crawler and monitoring signatures found in this project', async () => {
    const { BOT_FILTER_SQL } = await import('@/lib/posthog');
    for (const s of ['bot', 'crawl', 'spider', 'headless', 'python-requests', 'lighthouse', 'pingdom', 'uptime']) {
      expect(BOT_FILTER_SQL).toContain(s);
    }
    expect(BOT_FILTER_SQL).toContain('properties.$raw_user_agent');
  });

  it('reads coarse location fields but never precise coordinates', async () => {
    const fs = await import('node:fs/promises');
    const src = await fs.readFile('lib/posthog.ts', 'utf8');
    expect(src).toContain('$geoip_country_name');
    expect(src).toContain('$geoip_subdivision_1_name');
    // Postcode areas drive partner-coverage planning.
    expect(src).toContain('$geoip_postal_code');
    // Coordinates are more precise than any decision needs.
    expect(src).not.toContain('$geoip_latitude');
    expect(src).not.toContain('$geoip_longitude');
  });
});

describe('visitor locations panel', () => {
  it('reports not tracked until the website PostHog project is confirmed', async () => {
    process.env.POSTHOG_PROJECT_ID = '117202';
    process.env.POSTHOG_PERSONAL_API_KEY = 'phx_test';
    const { getVisitorLocations, getVisitorPostcodes } = await import('@/lib/posthog');
    expect(await getVisitorLocations(28)).toEqual({ state: 'not_tracked' });
    expect(await getVisitorPostcodes(28)).toEqual({ state: 'not_tracked' });
  });
});

describe('speed-test traffic', () => {
  it('excludes PageSpeed Insights / Lighthouse emulated devices', async () => {
    const { BOT_FILTER_SQL } = await import('@/lib/posthog');
    expect(BOT_FILTER_SQL).toContain('moto g power (2022)');
    expect(BOT_FILTER_SQL).toContain('$screen_width, 0) = 800');
  });
});

describe('scanner and editor-preview traffic', () => {
  it('excludes the 1920x1080 Los Angeles-time scanner and Wagtail admin previews', async () => {
    const { BOT_FILTER_SQL } = await import('@/lib/posthog');
    expect(BOT_FILTER_SQL).toContain("'America/Los_Angeles'");
    expect(BOT_FILTER_SQL).toContain("'/admin/'");
  });
});
