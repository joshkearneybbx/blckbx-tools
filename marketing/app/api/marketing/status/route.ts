import { sourcesConnected } from '@/lib/marketing/sources';

export const dynamic = 'force-dynamic';

/** Which sources are connected, so pages can say "not connected yet" instead of showing 0. */
export async function GET() {
  return Response.json(sourcesConnected());
}
