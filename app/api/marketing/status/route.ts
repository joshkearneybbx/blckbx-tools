import { getEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** Which sources are connected, so pages can say "Not connected yet" instead of showing 0. */
export async function GET() {
  const env = getEnv();
  return Response.json({
    email: env.brevo.available,
    blckbook: env.blckbook.available,
    website: env.posthog.available && env.marketingSitePosthogConfirmed && !env.mockPosthog,
    search: env.gsc.available && !env.mockGsc,
    seo: env.openseo.available,
    linkedin: false,
  });
}
