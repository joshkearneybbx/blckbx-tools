import { formatCount, formatPercent } from './compare';
import type { MarketingPeriodKey } from './period';

/**
 * The Overview's one-line headline and short summary, built only from
 * verified numbers. No causes are claimed. Mixed results never produce a
 * positive headline, and figures without a baseline are not described as
 * rising or falling.
 */
export interface SummaryFact {
  id: string;
  /** Start of a sentence: "New paying members", "The latest email's click rate" */
  subject: string;
  /** Mid-sentence form: "new paying members", "the latest email's click rate" */
  subjectMid: string;
  /** For a one-fact headline: "New members" → "New members up." */
  short: string;
  /** Used when there is nothing to compare: "BlckBook had 561 visitors" */
  statement: string;
  /** Optional grouping for those statements: "BlckBook" + "561 visitors" → "BlckBook had 561 visitors and 116 new sign-ups". */
  source?: string;
  tail?: string;
  kind: 'count' | 'rate';
  current: number | null;
  previous: number | null;
  favourable: 'higher' | 'lower';
  /** Lower numbers are more important. */
  priority: number;
}

export type SummaryTone = 'good' | 'bad' | 'mixed' | 'steady' | 'none';

export interface MonthlySummary {
  headline: string;
  sentences: string[];
  tone: SummaryTone;
}

interface PeriodInfo {
  key: MarketingPeriodKey;
  /** "October 2026", "November so far", "Last 30 days" */
  label: string;
}

type Direction = 'up' | 'down' | 'flat';

/** Changes smaller than this are "steady", not news. */
const FLAT_COUNT = 0.02;
const FLAT_RATE_POINTS = 0.5;

export function direction(f: SummaryFact): Direction | null {
  if (f.current === null || f.previous === null) return null;
  if (f.kind === 'rate') {
    const points = (f.current - f.previous) * 100;
    if (Math.abs(points) < FLAT_RATE_POINTS) return 'flat';
    return points > 0 ? 'up' : 'down';
  }
  if (f.current === f.previous) return 'flat';
  if (f.previous === 0) return 'up';
  const change = (f.current - f.previous) / f.previous;
  if (Math.abs(change) < FLAT_COUNT) return 'flat';
  return change > 0 ? 'up' : 'down';
}

function isGood(f: SummaryFact, d: Direction): boolean {
  return (d === 'up' && f.favourable === 'higher') || (d === 'down' && f.favourable === 'lower');
}

function value(f: SummaryFact, n: number): string {
  return f.kind === 'rate' ? formatPercent(n) : formatCount(n);
}

function phrase(f: SummaryFact, d: Direction, mid: boolean): string {
  const subject = mid ? f.subjectMid : f.subject;
  const from = value(f, f.previous as number);
  const to = value(f, f.current as number);
  if (d === 'flat') return `${subject} held steady at ${to}`;
  return `${subject} ${d === 'up' ? 'rose' : 'fell'} from ${from} to ${to}`;
}

const MONTH_ONLY = /^(\w+)/;

function headlineFor(tone: SummaryTone, period: PeriodInfo): string {
  const month = MONTH_ONLY.exec(period.label)?.[1] ?? period.label;
  const table: Record<MarketingPeriodKey, Record<Exclude<SummaryTone, 'none'>, string>> = {
    last_month: {
      good: 'A month of growth.',
      bad: 'A quieter month.',
      mixed: 'A mixed month.',
      steady: 'A steady month.',
    },
    this_month: {
      good: `A good start to ${month}.`,
      bad: `A slower start to ${month}.`,
      mixed: `A mixed start to ${month}.`,
      steady: `A steady start to ${month}.`,
    },
    '30d': {
      good: 'A good 30 days.',
      bad: 'A quieter 30 days.',
      mixed: 'A mixed 30 days.',
      steady: 'A steady 30 days.',
    },
    last_week: {
      good: 'A good week.',
      bad: 'A quieter week.',
      mixed: 'A mixed week.',
      steady: 'A steady week.',
    },
    custom: {
      good: 'Up on the period before.',
      bad: 'Down on the period before.',
      mixed: 'Mixed results.',
      steady: 'Steady on the period before.',
    },
    // Running totals have no comparison, so only the 'none' headline is used.
    since_launch: {
      good: 'Since launch.',
      bad: 'Since launch.',
      mixed: 'Since launch.',
      steady: 'Since launch.',
    },
  };
  if (tone === 'none') {
    if (period.key === '30d') return 'The last 30 days at a glance.';
    if (period.key === 'since_launch') return 'Since launch at a glance.';
    if (period.key === 'custom') return 'The chosen dates at a glance.';
    return `${period.label} at a glance.`;
  }
  return table[period.key][tone];
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function buildMonthlySummary(
  facts: SummaryFact[],
  period: PeriodInfo,
  missingSources: string[] = []
): MonthlySummary {
  const ordered = [...facts].sort((a, b) => a.priority - b.priority);
  const withValue = ordered.filter((f) => f.current !== null);
  const compared = withValue
    .map((f) => ({ f, d: direction(f) }))
    .filter((x): x is { f: SummaryFact; d: Direction } => x.d !== null);

  const waiting = missingSources.length ? `We're still waiting for ${joinList(missingSources)} to be connected.` : '';

  if (withValue.length === 0) {
    return {
      headline: 'Nothing to report yet.',
      sentences: [waiting || 'There are no figures for this period yet.'],
      tone: 'none',
    };
  }

  if (compared.length === 0) {
    return {
      headline: headlineFor('none', period),
      sentences: [...statementsFor(withValue), 'There are no earlier figures to compare with yet.'],
      tone: 'none',
    };
  }

  const good = compared.filter((x) => x.d !== 'flat' && isGood(x.f, x.d));
  const bad = compared.filter((x) => x.d !== 'flat' && !isGood(x.f, x.d));
  const tone: SummaryTone = good.length && bad.length ? 'mixed' : good.length ? 'good' : bad.length ? 'bad' : 'steady';

  let headline = headlineFor(tone, period);
  // One comparable figure is not "a month of growth": name it instead.
  if (compared.length === 1 && tone !== 'steady') {
    const only = compared[0];
    headline = `${only.f.short} ${only.d === 'up' ? 'up' : 'down'}.`;
  }

  let first: string;
  if (tone === 'mixed') {
    first = `${phrase(good[0].f, good[0].d, false)}, while ${phrase(bad[0].f, bad[0].d, true)}.`;
  } else {
    const movers = tone === 'good' ? good : tone === 'bad' ? bad : compared;
    const parts = movers.slice(0, 2).map((x, i) => phrase(x.f, x.d, i > 0));
    first = `${parts.join(' and ')}.`;
  }

  const sentences = [first];
  const uncompared = withValue.length - compared.length;
  if (uncompared > 0) sentences.push('Some figures have nothing earlier to compare with yet.');
  if (waiting) sentences.push(waiting);
  return { headline, sentences: sentences.slice(0, 3), tone };
}

/** Up to two sentences, one per source: "BlckBook had 118 new sign-ups and 581 visitors." */
function statementsFor(facts: SummaryFact[]): string[] {
  const groups: { source: string | null; facts: SummaryFact[] }[] = [];
  for (const f of facts) {
    const g = f.source ? groups.find((x) => x.source === f.source) : undefined;
    if (g) g.facts.push(f);
    else groups.push({ source: f.source ?? null, facts: [f] });
  }
  return groups.slice(0, 2).map((g) =>
    g.source && g.facts.every((f) => f.tail)
      ? `${g.source} had ${joinList(g.facts.slice(0, 2).map((f) => f.tail as string))}.`
      : `${g.facts[0].statement}.`
  );
}
