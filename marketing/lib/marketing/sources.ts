import 'server-only';
import { formatDateLong } from './compare';
import { getEnv } from '../env';
import { getBlckbookReport, type BlckbookReport } from '../blckbook';
import { getBrevoDataStart, getBrevoSignups, getCampaignReport, listSentCampaigns, type BrevoSignups, type CampaignReport, type CampaignSummary } from '../brevo';
import { compared, withoutComparison, type Compared, type MarketingPeriod } from './period';
import { cached } from './respond';
import { buildMonthlySummary, type MonthlySummary, type SummaryFact } from './summary';
import { getTrend } from './trend';
import type { TrendMetric, TrendResponse } from './trendPoints';
import { getWebsiteReport, type WebsiteReport } from './website';
import {
  DEMO_CAMPAIGNS,
  demoBlckbook,
  demoBrevoSignups,
  demoCampaignReport,
  demoTrend,
  demoWebsite,
  isDemoMode,
} from './demo';

/**
 * Every marketing number goes through here, so pages, the Tools section and
 * the monthly summary share one cache and one set of definitions. In local
 * development MARKETING_DEMO=1 swaps in clearly labelled example data.
 */
const span = (p: MarketingPeriod) => `${p.current.start}:${p.current.end}:${p.previous.start}`;

/** Running totals ("since launch") carry no previous figures. */
const forPeriod = <T,>(p: MarketingPeriod, x: T): T => (p.comparable ? x : withoutComparison(x));

export function sourcesConnected() {
  const env = getEnv();
  const demo = isDemoMode();
  return {
    demo,
    email: demo || env.brevo.available,
    blckbook: demo || env.blckbook.available,
    website: demo || (env.posthog.available && env.marketingSitePosthogConfirmed && !env.mockPosthog),
    search: env.gsc.available && !env.mockGsc,
    seo: env.openseo.available,
    linkedin: false,
  };
}

export function loadWebsite(p: MarketingPeriod): Promise<WebsiteReport> {
  if (isDemoMode()) return Promise.resolve(forPeriod(p, demoWebsite()));
  return cached(`website:${span(p)}`, () => getWebsiteReport(p.current, p.previous)).then((r) => forPeriod(p, r));
}

export type BlckbookResult = BlckbookReport | { connected: false };

export function loadBlckbook(p: MarketingPeriod): Promise<BlckbookResult> {
  if (isDemoMode()) return Promise.resolve(forPeriod(p, demoBlckbook(p)));
  if (!getEnv().blckbook.available) return Promise.resolve({ connected: false });
  return cached(`blckbook:${span(p)}`, () => getBlckbookReport(p.current, p.previous)).then((r) => forPeriod(p, r));
}

/**
 * New Brevo contacts. "Since launch" means since BlckBx started using Brevo (January 2026) for email,
 * not BlckBook's launch, so `since` says when the count starts.
 */
export async function loadBrevoSignups(p: MarketingPeriod): Promise<BrevoSignups & { since: string | null }> {
  if (isDemoMode()) return { ...demoBrevoSignups(), since: null };
  if (p.key === 'since_launch') {
    const start = (await cached('brevo:start', () => getBrevoDataStart())) ?? p.current.start;
    const r = await cached(`brevo:signups:since:${start}:${p.current.end}`, () =>
      getBrevoSignups({ start, end: p.current.end }, { start, end: '1970-01-01' })
    );
    return { ...r, since: start };
  }
  return { ...(await cached(`brevo:signups:${span(p)}`, () => getBrevoSignups(p.current, p.previous))), since: null };
}

export function loadCampaigns(fresh = false): Promise<CampaignSummary[]> {
  if (isDemoMode()) return Promise.resolve(DEMO_CAMPAIGNS);
  return cached('brevo:campaigns', () => listSentCampaigns(12), fresh);
}

export function loadCampaignReport(id: number, fresh = false): Promise<CampaignReport> {
  if (isDemoMode()) return Promise.resolve(demoCampaignReport(id));
  return cached(`brevo:report:${id}`, () => getCampaignReport(id), fresh);
}

export type EmailResult =
  | { connected: false }
  | {
      connected: true;
      campaigns: CampaignSummary[];
      report: CampaignReport | null;
      /** The campaign sent before the selected one, for comparison. */
      previousReport: CampaignReport | null;
    };

/** Emails delivered to fewer people than this are treated as tests and not used for comparisons. */
export const MIN_COMPARABLE_SEND = 20;

export async function loadEmail(requested: number | null, fresh = false): Promise<EmailResult> {
  if (!isDemoMode() && !getEnv().brevo.available) return { connected: false };
  const campaigns = await loadCampaigns(fresh);
  const idx = Math.max(0, requested === null ? 0 : campaigns.findIndex((c) => c.id === requested));
  const id = campaigns[idx]?.id;
  // Compare with the previous real send, skipping test sends to a handful of people.
  const beforeId = campaigns.slice(idx + 1).find((c) => !c.stats || c.stats.delivered >= MIN_COMPARABLE_SEND)?.id;
  const [report, previousReport] = await Promise.all([
    id ? loadCampaignReport(id, fresh) : null,
    // A failed comparison should not hide the selected email.
    beforeId ? loadCampaignReport(beforeId, fresh).catch(() => null) : null,
  ]);
  return { connected: true, campaigns, report, previousReport };
}

export function loadTrend(metric: TrendMetric): Promise<TrendResponse> {
  if (isDemoMode()) return Promise.resolve(demoTrend(metric));
  return cached(`trend:${metric}`, () => getTrend(metric));
}

// ------------------------------------------------------------- sign-ups

export type SignupLine =
  | { key: string; label: string; source: string; status: 'ok'; count: Compared; detail?: { label: string; count: Compared }[] }
  | { key: string; label: string; source: string; status: 'not_connected' | 'no_data' | 'error'; message: string };

/**
 * Each kind of sign-up loads on its own, so one failing never blanks the
 * others. They overlap (one person can be in several), so they are never summed.
 */
export async function loadSignupLines(p: MarketingPeriod): Promise<SignupLine[]> {
  const env = getEnv();
  const demo = isDemoMode();

  const website = loadWebsite(p)
    .then((r): SignupLine[] =>
      r.connected && r.beforeLaunch
        ? [
            { key: 'members', label: 'New paying members', source: 'paid on the website', status: 'no_data', message: r.message },
            { key: 'enquiries', label: 'Enquiries and call requests', source: 'website', status: 'no_data', message: r.message },
          ]
        : r.connected
        ? [
            { key: 'members', label: 'New paying members', source: 'paid on the website', status: 'ok', count: r.newMembers },
            { key: 'enquiries', label: 'Enquiries and call requests', source: 'website', status: 'ok', count: r.enquiries },
          ]
        : [
            { key: 'members', label: 'New paying members', source: 'paid on the website', status: 'not_connected', message: r.reason },
            { key: 'enquiries', label: 'Enquiries and call requests', source: 'website', status: 'not_connected', message: r.reason },
          ]
    )
    .catch((err): SignupLine[] => {
      console.error('[marketing:signups] website', err);
      return [
        { key: 'members', label: 'New paying members', source: 'paid on the website', status: 'error', message: "We couldn't load the website just now." },
        { key: 'enquiries', label: 'Enquiries and call requests', source: 'website', status: 'error', message: "We couldn't load the website just now." },
      ];
    });

  const newsletter = (async (): Promise<SignupLine> => {
    const base = { key: 'newsletter', label: 'New email contacts', source: 'Brevo' };
    if (!demo && !env.brevo.available) return { ...base, status: 'not_connected', message: "Brevo isn't connected yet." };
    const r = await loadBrevoSignups(p);
    return {
      ...base,
      ...(r.since ? { source: `Brevo, since ${formatDateLong(r.since)}` } : {}),
      status: 'ok',
      count: compared(r.current, p.comparable ? r.previous : null),
      detail: r.byList.slice(0, 6).map((l) => ({ label: l.listName, count: compared(l.current, p.comparable ? l.previous : null) })),
    };
  })().catch((err): SignupLine => {
    console.error('[marketing:signups] brevo', err);
    return { key: 'newsletter', label: 'New email contacts', source: 'Brevo', status: 'error', message: "We couldn't load Brevo just now." };
  });

  const blckbook = loadBlckbook(p)
    .then((r): SignupLine => {
      const base = { key: 'blckbook', label: 'BlckBook sign-ups', source: 'blckbook.app' };
      if (!r.connected) return { ...base, status: 'not_connected', message: "BlckBook isn't connected yet." };
      if (r.coverage.current === 'none') {
        return { ...base, status: 'no_data', message: r.notes[0] ?? 'No BlckBook data for this period.' };
      }
      return { ...base, status: 'ok', count: r.signups };
    })
    .catch((err): SignupLine => {
      console.error('[marketing:signups] blckbook', err);
      return { key: 'blckbook', label: 'BlckBook sign-ups', source: 'blckbook.app', status: 'error', message: "We couldn't load BlckBook just now." };
    });

  const [w, n, b] = await Promise.all([website, newsletter, blckbook]);
  return [...w, n, b];
}

// ------------------------------------------------------------- summary

function inPeriod(iso: string | null, p: MarketingPeriod): boolean {
  if (!iso) return false;
  const day = iso.slice(0, 10);
  return day >= p.current.start && day <= p.current.end;
}

const settle = <T,>(promise: Promise<T>) => promise.then((v) => v, () => null);

/** The plain-English headline at the top of the Overview, from verified figures only. */
export async function loadSummary(p: MarketingPeriod): Promise<MonthlySummary & { demo: boolean }> {
  const connected = sourcesConnected();
  const [website, blckbook, brevo, email] = await Promise.all([
    connected.website ? settle(loadWebsite(p)) : null,
    connected.blckbook ? settle(loadBlckbook(p)) : null,
    connected.email ? settle(loadBrevoSignups(p)) : null,
    connected.email ? settle(loadEmail(null)) : null,
  ]);

  const facts: SummaryFact[] = [];
  const count = (
    id: string,
    priority: number,
    subject: string,
    subjectMid: string,
    short: string,
    c: Compared,
    statement: (n: string) => string,
    source?: string,
    tail?: (n: string) => string
  ) => {
    if (c.value === null) return;
    facts.push({
      id,
      priority,
      subject,
      subjectMid,
      short,
      kind: 'count',
      favourable: 'higher',
      current: c.value,
      previous: c.previous,
      statement: statement(c.value.toLocaleString('en-GB')),
      source,
      tail: tail?.(c.value.toLocaleString('en-GB')),
    });
  };

  if (website?.connected && !website.beforeLaunch) {
    count('members', 1, 'New paying members', 'new paying members', 'New members', website.newMembers, (n) => `${n} people became paying members`, 'The website', (n) => `${n} new paying members`);
    count('enquiries', 2, 'Enquiries and call requests', 'enquiries and call requests', 'Enquiries', website.enquiries, (n) => `${n} enquiries and call requests came in`, 'The website', (n) => `${n} enquiries and call requests`);
    count('visitors', 5, 'Website visitors', 'website visitors', 'Website visitors', website.visitors, (n) => `The website had ${n} visitors`, 'The website', (n) => `${n} visitors`);
  }
  if (blckbook?.connected) {
    count('blckbook-signups', 3, 'BlckBook sign-ups', 'BlckBook sign-ups', 'BlckBook sign-ups', blckbook.signups, (n) => `BlckBook gained ${n} new sign-ups`, 'BlckBook', (n) => `${n} new sign-ups`);
    count('blckbook-visitors', 6, 'BlckBook visitors', 'BlckBook visitors', 'BlckBook visitors', blckbook.visitors, (n) => `BlckBook had ${n} visitors`, 'BlckBook', (n) => `${n} visitors`);
  }
  if (brevo) {
    count('newsletter', 4, 'New email contacts', 'new email contacts', 'Email contacts', compared(brevo.current, p.comparable ? brevo.previous : null), (n) => `${n} new email contacts joined`, 'Brevo', (n) => `${n} new email contacts`);
  }
  // Only an email sent during the period says something about the period.
  if (email?.connected && email.report && inPeriod(email.report.sentAt, p) && email.report.clickRate !== null) {
    facts.push({
      id: 'email-clicks',
      priority: 7,
      subject: "The latest email's click rate",
      subjectMid: "the latest email's click rate",
      short: 'Email clicks',
      kind: 'rate',
      favourable: 'higher',
      current: email.report.clickRate,
      previous: email.previousReport?.clickRate ?? null,
      statement: `${Math.round(email.report.clickRate * 1000) / 10}% of people clicked the latest email`,
    });
  }

  const missing = [
    !connected.website && 'the website',
    !connected.email && 'Brevo',
    !connected.blckbook && 'BlckBook',
  ].filter((x): x is string => Boolean(x));

  const summary = buildMonthlySummary(facts, p, missing);
  // A connected source with no data for the period says so, rather than vanishing.
  if (blckbook?.connected && blckbook.coverage.current === 'none' && blckbook.notes[0]) {
    summary.sentences = [...summary.sentences, blckbook.notes[0]].slice(0, 3);
  }
  return { ...summary, demo: connected.demo };
}
