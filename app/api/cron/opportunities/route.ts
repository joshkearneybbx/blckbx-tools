import { getEnv } from '@/lib/env';
import { runNightlyRules } from '@/lib/opportunities';

export const revalidate = 0;

/**
 * Nightly opportunities job. Protect with CRON_SECRET; invoke from any
 * scheduler (Coolify cron, crontab, GitHub Action):
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://host/api/cron/opportunities
 */
export async function POST(request: Request) {
  const env = getEnv();
  const auth = request.headers.get('authorization') ?? '';
  if (!env.cronSecret || auth !== `Bearer ${env.cronSecret}`) {
    return Response.json({ error: 'Missing or invalid bearer token' }, { status: 401 });
  }
  try {
    const result = await runNightlyRules();
    return Response.json(result);
  } catch (err) {
    console.error('[cron/opportunities] failed:', err);
    return Response.json({ error: 'Nightly job failed', detail: String(err) }, { status: 500 });
  }
}
