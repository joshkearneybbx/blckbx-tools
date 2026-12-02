import type { Period } from '../types';

/**
 * LinkedIn figures only exist for days someone uploaded. For a chosen period
 * this works out which days the figures actually cover, and whether the
 * earlier period is covered well enough to compare with. Uncovered days are
 * missing data, never zero.
 */
export interface Coverage {
  /** The days the figures cover inside the chosen period, or null if none. */
  current: Period | null;
  /** Same-length earlier window, only when it is fully covered and comparison makes sense. */
  previous: Period | null;
  /** Days in the chosen period with no upload, inside the covered span (holes). */
  gaps: number;
  /** True when the covered days are the whole chosen period. */
  complete: boolean;
}

const DAY_MS = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function daysBetween(p: Period): string[] {
  const out: string[] = [];
  for (let t = ms(p.start); t <= ms(p.end); t += DAY_MS) out.push(iso(t));
  return out;
}

export function coverageFor(
  period: { current: Period; previous: Period; comparable: boolean },
  covered: Set<string>
): Coverage {
  const inWindow = daysBetween(period.current).filter((d) => covered.has(d));
  if (!inWindow.length) return { current: null, previous: null, gaps: 0, complete: false };

  const current = { start: inWindow[0], end: inWindow[inWindow.length - 1] };
  const span = daysBetween(current);
  const gaps = span.length - inWindow.length;
  const complete = gaps === 0 && current.start === period.current.start && current.end === period.current.end;

  // Compare like with like: the same number of days from the start of the earlier window,
  // and only if the figures start where the chosen period starts and have no holes.
  let previous: Period | null = null;
  if (period.comparable && gaps === 0 && current.start === period.current.start) {
    const candidate = { start: period.previous.start, end: iso(ms(period.previous.start) + (span.length - 1) * DAY_MS) };
    if (candidate.end <= period.previous.end && daysBetween(candidate).every((d) => covered.has(d))) previous = candidate;
  }
  return { current, previous, gaps, complete };
}
