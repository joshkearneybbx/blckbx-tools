/**
 * Plain-English comparisons for the marketing dashboard. Pure (no server
 * imports) so pages and the summary use exactly the same rules.
 *
 * - Counts: percentage change; "Up from 0" when the baseline is zero.
 * - Rates: absolute percentage-point difference.
 * - Positions: places, where a lower number is better.
 * - Arrow follows movement; tone follows whether that movement is good.
 */

export type Favourable = 'higher' | 'lower' | 'neither';
export type Movement = 'up' | 'down' | 'same' | 'none';
export type Tone = 'good' | 'bad' | 'neutral';

export interface ChangeDescription {
  movement: Movement;
  tone: Tone;
  /** The short, emphasised part: "Up 20%", "Up from 0", "No change". */
  headline: string;
  /** The context after it: "on September (15)". Empty when there is no comparison. */
  context: string;
  /** Headline and context as one sentence, for screen readers and single-line use. */
  text: string;
}

export const NO_BASELINE = 'No earlier numbers to compare with yet';

export function formatCount(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  return Math.round(n).toLocaleString('en-GB');
}

/** "1 person", "2 people", "1,240 readers": a count with the right word. */
export function countOf(n: number | null | undefined, one: string, many: string): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  return `${formatCount(n)} ${Math.round(n) === 1 ? one : many}`;
}

/** 0.084 → "8.4%"; 0.5 → "50%". */
export function formatPercent(fraction: number | null | undefined, digits = 1): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) return '–';
  const pct = fraction * 100;
  if (pct !== 0 && Math.abs(pct) < 0.1) return `${pct < 0 ? '-' : ''}<0.1%`;
  const rounded = Math.abs(pct) >= 10 ? Math.round(pct).toString() : trimZero(pct.toFixed(digits));
  return `${rounded}%`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '–';
  const s = Math.round(seconds);
  if (s < 60) return `${s} sec`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${m} min ${rest} sec` : `${m} min`;
}

/** "2026-10-20T09:00:00Z" → "20 October 2026" */
export function formatDateLong(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
}

function trimZero(s: string): string {
  return s.replace(/\.0$/, '');
}

function toneFor(movement: Movement, favourable: Favourable): Tone {
  if (movement === 'same' || movement === 'none' || favourable === 'neither') return 'neutral';
  const good = favourable === 'higher' ? movement === 'up' : movement === 'down';
  return good ? 'good' : 'bad';
}

function result(movement: Movement, favourable: Favourable, headline: string, context: string): ChangeDescription {
  return {
    movement,
    tone: toneFor(movement, favourable),
    headline,
    context,
    text: context ? `${headline} ${context}` : headline,
  };
}

const none = (): ChangeDescription => result('none', 'neither', NO_BASELINE, '');

interface Options {
  /** "September", "the 30 days before", "the previous email" */
  compareLabel: string;
  favourable?: Favourable;
}

export function describeCountChange(
  current: number | null | undefined,
  previous: number | null | undefined,
  { compareLabel, favourable = 'higher' }: Options
): ChangeDescription {
  if (current === null || current === undefined || previous === null || previous === undefined) return none();
  const on = `on ${compareLabel}`;
  if (previous === 0) {
    if (current === 0) return result('same', favourable, 'No change', `${on} (0)`);
    return result('up', favourable, 'Up from 0', on);
  }
  const pct = ((current - previous) / previous) * 100;
  const rounded = Math.abs(pct) >= 10 ? Math.round(Math.abs(pct)).toString() : trimZero(Math.abs(pct).toFixed(1));
  if (current === previous || rounded === '0') {
    return result('same', favourable, 'No change', `${on} (${formatCount(previous)})`);
  }
  const up = pct > 0;
  return result(up ? 'up' : 'down', favourable, `${up ? 'Up' : 'Down'} ${rounded}%`, `${on} (${formatCount(previous)})`);
}

/** Rates are fractions (0.084 = 8.4%). The change is in percentage points, never percent-of-percent. */
export function describeRateChange(
  current: number | null | undefined,
  previous: number | null | undefined,
  { compareLabel, favourable = 'higher' }: Options
): ChangeDescription {
  if (current === null || current === undefined || previous === null || previous === undefined) return none();
  const points = (current - previous) * 100;
  const rounded = trimZero(Math.abs(points).toFixed(1));
  const context = `from ${formatPercent(previous)} ${on(compareLabel)}`;
  if (rounded === '0') return result('same', favourable, 'No change', context);
  const up = points > 0;
  const unit = rounded === '1' ? 'percentage point' : 'percentage points';
  return result(up ? 'up' : 'down', favourable, `${up ? 'Up' : 'Down'} ${rounded} ${unit}`, context);
}

function on(label: string): string {
  return `on ${label}`;
}

/** Average Google position: 1 is the top. A lower number is an improvement, shown as moving up. */
export function describePositionChange(
  current: number | null | undefined,
  previous: number | null | undefined,
  { compareLabel }: { compareLabel: string }
): ChangeDescription {
  if (current === null || current === undefined || previous === null || previous === undefined) return none();
  const places = previous - current;
  const rounded = trimZero(Math.abs(places).toFixed(1));
  const context = `from ${trimZero(previous.toFixed(1))} ${on(compareLabel)}`;
  if (rounded === '0') return result('same', 'higher', 'No change', context);
  const improved = places > 0;
  const unit = rounded === '1' ? 'place' : 'places';
  return result(improved ? 'up' : 'down', 'higher', `${improved ? 'Up' : 'Down'} ${rounded} ${unit}`, context);
}
