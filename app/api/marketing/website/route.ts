import { getWebsiteReport } from '@/lib/marketing/website';
import { cached, failure, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const period = periodFrom(new URL(request.url));
  try {
    const report = await cached(`website:${period.current.start}:${period.current.end}`, () =>
      getWebsiteReport(period.current, period.previous)
    );
    return Response.json({ period, ...report });
  } catch (err) {
    return failure('the website', err);
  }
}
