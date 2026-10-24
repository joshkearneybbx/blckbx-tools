import { getEnv } from '@/lib/env';
import { isDbAvailable } from '@/lib/db/client';

export const revalidate = 0;

export async function GET() {
  const env = getEnv();
  return Response.json({
    mock: env.mockData,
    posthogAvailable: env.posthog.available,
    gscAvailable: env.gsc.available,
    dbAvailable: isDbAvailable(),
    conversionEvent: env.conversionEvent,
    brandTerms: env.brandTerms,
  });
}
