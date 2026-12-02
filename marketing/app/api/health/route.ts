import { getEnv } from '@/lib/env';
import { isDbAvailable } from '@/lib/db/client';

export const revalidate = 0;

export async function GET() {
  const env = getEnv();
  return Response.json({
    mockPosthog: env.mockPosthog,
    mockGsc: env.mockGsc,
    posthogAvailable: env.posthog.available,
    gscAvailable: env.gsc.available,
    dbAvailable: isDbAvailable(),
    openseoConfigured: env.openseo.available,
    falConfigured: env.falConfigured,
    conversionEvent: env.conversionEvent,
    conversionTrackingConfirmed: env.conversionTrackingConfirmed,
    marketingSitePosthogConfirmed: env.marketingSitePosthogConfirmed,
    funnelTrackingConfirmed: env.funnelTrackingConfirmed,
    brandTerms: env.brandTerms,
  });
}
