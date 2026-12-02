import { getEnv } from '@/lib/env';
import { isDemoMode } from '@/lib/marketing/demo';
import { emailSendsByDay } from '@/lib/marketing/emailSends';
import { failure } from '@/lib/marketing/respond';
import { loadCampaigns } from '@/lib/marketing/sources';

export const dynamic = 'force-dynamic';

/** The days real Brevo emails went out (test sends skipped), for marking on the day-by-day charts. */
export async function GET() {
  if (!isDemoMode() && !getEnv().brevo.available) return Response.json({ connected: false, sends: [] });
  try {
    return Response.json({ connected: true, sends: emailSendsByDay(await loadCampaigns()) });
  } catch (err) {
    return failure('Brevo', err);
  }
}
