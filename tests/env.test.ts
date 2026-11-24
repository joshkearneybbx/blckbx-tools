import { afterEach, describe, expect, it } from 'vitest';

const KEYS = ['MOCK_DATA', 'MOCK_POSTHOG', 'MOCK_GSC', 'POSTHOG_PERSONAL_API_KEY', 'POSTHOG_PROJECT_ID', 'GSC_SERVICE_ACCOUNT_JSON', 'POSTHOG_MARKETING_SITE_CONFIRMED', 'CONVERSION_TRACKING_CONFIRMED', 'FUNNEL_TRACKING_CONFIRMED'];

afterEach(() => {
  for (const k of KEYS) delete process.env[k];
});

describe('per-source mock flags (each connection goes live on its own)', () => {
  it('MOCK_DATA=1 mocks both sources', async () => {
    process.env.MOCK_DATA = '1';
    const { getEnv } = await import('@/lib/env');
    const env = getEnv();
    expect(env.mockPosthog).toBe(true);
    expect(env.mockGsc).toBe(true);
  });

  it('clearing MOCK_DATA with no credentials reports both unavailable', async () => {
    const { getEnv } = await import('@/lib/env');
    const env = getEnv();
    expect(env.mockPosthog).toBe(false);
    expect(env.mockGsc).toBe(false);
    expect(env.posthog.available).toBe(false);
    expect(env.gsc.available).toBe(false);
  });

  it('PostHog can be live while Search Console stays mocked', async () => {
    process.env.MOCK_GSC = '1';
    process.env.POSTHOG_PROJECT_ID = '117202';
    process.env.POSTHOG_PERSONAL_API_KEY = 'phx_test';
    const { getEnv } = await import('@/lib/env');
    const env = getEnv();
    expect(env.mockPosthog).toBe(false);
    expect(env.mockGsc).toBe(true);
    expect(env.posthog.available).toBe(true);
    expect(env.gsc.available).toBe(true); // mocked counts as available
  });

  it('marketing and conversion confirmation default off', async () => {
    const { getEnv } = await import('@/lib/env');
    expect(getEnv().marketingSitePosthogConfirmed).toBe(false);
    expect(getEnv().conversionTrackingConfirmed).toBe(false);
    expect(getEnv().funnelTrackingConfirmed).toBe(false);
  });

  it('MOCK_POSTHOG forces PostHog to mock even with credentials set', async () => {
    process.env.MOCK_POSTHOG = '1';
    process.env.POSTHOG_PROJECT_ID = '117202';
    process.env.POSTHOG_PERSONAL_API_KEY = 'phx_test';
    const { getEnv } = await import('@/lib/env');
    expect(getEnv().mockPosthog).toBe(true);
  });
});
