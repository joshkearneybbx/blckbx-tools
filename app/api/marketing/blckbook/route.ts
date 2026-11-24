import { getEnv } from '@/lib/env';
import { getBlckbookReport } from '@/lib/blckbook';
import { cached, failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!getEnv().blckbook.available) return Response.json({ connected: false });
  const period = periodFrom(new URL(request.url));
  try {
    const report = await cached(`blckbook:${period.current.start}:${period.current.end}`, () =>
      getBlckbookReport(period.current, period.previous)
    );
    return Response.json({ period, ...report });
  } catch (err) {
    return failure('BlckBook', err);
  }
}
