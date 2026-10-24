import { parseRange } from './dateRange';
import { CHANNELS, type Channel, type RangeParam } from './types';

/** Query-string parsing for routes. Only enum values ever reach the data layer. */
export function rangeArg(url: URL): RangeParam {
  return parseRange(url.searchParams.get('range'));
}

export function channelArg(url: URL): Channel | null {
  const raw = url.searchParams.get('channel');
  if (!raw) return null;
  return (CHANNELS as string[]).includes(raw) ? (raw as Channel) : null;
}

export function panelError(source: string, panel: string, err: unknown): Response {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[${source}] panel "${panel}" failed:`, message);
  return Response.json(
    { error: `${source} failed for panel "${panel}"`, detail: message, source, panel },
    { status: 502 }
  );
}
