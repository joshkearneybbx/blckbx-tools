import { loadEmail } from '@/lib/marketing/sources';
import { failure } from '@/lib/marketing/respond';
import { isDemoMode } from '@/lib/marketing/demo';

export const dynamic = 'force-dynamic';

/** Recent sent campaigns, one full report (default: the latest) and the one sent before it. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get('campaign');
  const requested = raw && Number.isInteger(Number(raw)) ? Number(raw) : null;
  try {
    const result = await loadEmail(requested, url.searchParams.get('fresh') === '1');
    return Response.json({ ...result, demo: isDemoMode() });
  } catch (err) {
    return failure('Brevo', err);
  }
}
