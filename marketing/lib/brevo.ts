import 'server-only';
import { getEnv } from './env';
import type { Period } from './types';

/**
 * Brevo (email) — read-only use of the v3 API. The key is full-access, so it
 * is only ever sent from the server. Field names follow Brevo's own models
 * (GetCampaignStats / GetExtendedCampaignStats).
 */
const BASE = 'https://api.brevo.com/v3';

export class BrevoError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function brevo<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { apiKey } = getEnv().brevo;
  if (!apiKey) throw new BrevoError('Brevo is not connected (set BREVO_API_KEY).', 503);
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'api-key': apiKey, accept: 'application/json', 'content-type': 'application/json', ...init.headers },
    cache: 'no-store',
  });
  if (!res.ok) {
    let message = '';
    try {
      message = ((await res.json()) as { message?: string }).message ?? '';
    } catch {
      /* body not JSON */
    }
    // Brevo blocks keys used from unknown IPs until they are approved.
    if (res.status === 401 && /ip/i.test(message)) {
      throw new BrevoError(
        "Brevo refused this server's IP address. Approve it in Brevo → Security → Authorised IPs.",
        401
      );
    }
    throw new BrevoError(`Brevo request failed (${res.status})${message ? `: ${message}` : ''}`, res.status);
  }
  return (await res.json()) as T;
}

// ---------------------------------------------------------------- raw types

interface RawStats {
  listId?: number;
  uniqueClicks?: number;
  clickers?: number;
  complaints?: number;
  delivered?: number;
  sent?: number;
  softBounces?: number;
  hardBounces?: number;
  uniqueViews?: number;
  trackableViews?: number;
  /** Opens by Apple Mail's privacy protection, which opens every email automatically. */
  appleMppOpens?: number;
  unsubscriptions?: number;
  viewed?: number;
}

export interface RawCampaign {
  id: number;
  name: string;
  subject?: string;
  sentDate?: string;
  scheduledAt?: string;
  htmlContent?: string;
  recipients?: { lists?: number[]; segments?: number[] };
  statistics?: {
    globalStats?: RawStats;
    campaignStats?: RawStats[];
    linksStats?: Record<string, unknown>;
  };
}

interface RawList {
  id: number;
  name: string;
  uniqueSubscribers?: number;
  totalSubscribers?: number;
}

// ---------------------------------------------------------------- normalised

export interface CampaignLink {
  url: string;
  /** Button or link text from the email, or a short version of the URL. */
  label: string;
  clicks: number;
}

export interface CampaignListBreakdown {
  listId: number;
  listName: string;
  delivered: number;
  uniqueOpens: number;
  uniqueClickers: number;
  unsubscribes: number;
}

export interface CampaignReport {
  id: number;
  name: string;
  subject: string;
  sentAt: string | null;
  sent: number;
  delivered: number;
  uniqueOpens: number;
  openRate: number | null;
  /** People who clicked at least once. */
  uniqueClickers: number;
  /** Every click, including repeats. */
  totalClicks: number;
  clickRate: number | null;
  clickToOpenRate: number | null;
  unsubscribes: number;
  unsubscribeRate: number | null;
  bounces: number;
  complaints: number;
  links: CampaignLink[];
  byList: CampaignListBreakdown[];
  /** Names of the lists and segments it was sent to. */
  audience: string[];
  /** Opens that were Apple Mail opening the email automatically, not a person. */
  appleOpens: number;
  /**
   * Whether Brevo counted those automatic opens (and bot activity) in uniqueOpens.
   * Brevo leaves them out when "exclude Apple MPP and bot activity" is on (BlckBx turned
   * it on 4 December 2026); then the opens equal the trackable opens.
   */
  automaticOpensCounted: boolean;
}

export interface CampaignSummary {
  id: number;
  name: string;
  subject: string;
  sentAt: string | null;
  /** Headline figures from the campaign list, when Brevo includes them. */
  stats?: { delivered: number; openRate: number | null; clickRate: number | null; unsubscribes: number };
}

const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const rate = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)));
}

/** href → visible text (or image alt) for each link in the email body. */
export function linkLabelsFromHtml(html: string | undefined): Map<string, string> {
  const labels = new Map<string, string>();
  if (!html) return labels;
  const anchor = /<a\b[^>]*?href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(anchor)) {
    const href = decodeEntities(m[2]).trim();
    const inner = m[3];
    let text = decodeEntities(inner.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (!text) {
      const alt = /alt\s*=\s*(["'])(.*?)\1/i.exec(inner);
      text = alt ? `Image: ${decodeEntities(alt[2]).trim()}` : '';
    }
    if (text && !labels.has(href)) labels.set(href, text.slice(0, 80));
  }
  return labels;
}

export function shortUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/$/, '');
    return `${u.hostname.replace(/^www\./, '')}${path}`;
  } catch {
    return url;
  }
}

function clicksFrom(value: unknown): number {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    return n(o.nbClick ?? o.clicks ?? o.count);
  }
  return 0;
}

/** Brevo's own unsubscribe/mirror links are not "buttons" people chose. */
function isHousekeepingLink(url: string): boolean {
  return /unsubscribe|\[(UNSUBSCRIBE|MIRROR)\]|\{\{\s*(unsubscribe|mirror)/i.test(url);
}

export function normaliseCampaign(raw: RawCampaign, listNames: Map<number, string>, segmentNames: Map<number, string> = new Map()): CampaignReport {
  const perList = raw.statistics?.campaignStats ?? [];
  const global = raw.statistics?.globalStats;
  // globalStats is sometimes all zeros; fall back to summing the per-list rows.
  const sum = (key: keyof RawStats) => perList.reduce((t, s) => t + n(s[key]), 0);
  const pick = (key: keyof RawStats) => (global && n(global.delivered) > 0 ? n(global[key]) : sum(key));

  const delivered = pick('delivered');
  const uniqueOpens = pick('uniqueViews');
  const uniqueClickers = pick('uniqueClicks');
  const unsubscribes = pick('unsubscriptions');

  const labels = linkLabelsFromHtml(raw.htmlContent);
  const links = Object.entries(raw.statistics?.linksStats ?? {})
    .filter(([url]) => !isHousekeepingLink(url))
    .map(([url, v]) => ({ url, label: labels.get(url) ?? shortUrl(url), clicks: clicksFrom(v) }))
    .filter((l) => l.clicks > 0)
    .sort((a, b) => b.clicks - a.clicks);

  return {
    id: raw.id,
    name: raw.name,
    subject: raw.subject ?? '',
    sentAt: raw.sentDate ?? raw.scheduledAt ?? null,
    sent: pick('sent'),
    delivered,
    uniqueOpens,
    openRate: rate(uniqueOpens, delivered),
    uniqueClickers,
    totalClicks: pick('clickers'),
    clickRate: rate(uniqueClickers, delivered),
    clickToOpenRate: rate(uniqueClickers, uniqueOpens),
    unsubscribes,
    unsubscribeRate: rate(unsubscribes, delivered),
    bounces: pick('softBounces') + pick('hardBounces'),
    complaints: pick('complaints'),
    links,
    audience: [
      ...(raw.recipients?.lists ?? []).map((id) => listNames.get(id) ?? `List ${id}`),
      ...(raw.recipients?.segments ?? []).map((id) => segmentNames.get(id) ?? `Segment ${id}`),
    ],
    appleOpens: global && n(global.delivered) > 0 ? n(global.appleMppOpens) : 0,
    automaticOpensCounted: Boolean(global) && n(global?.uniqueViews) > n(global?.trackableViews),
    byList: perList
      .filter((s) => typeof s.listId === 'number')
      .map((s) => ({
        listId: s.listId as number,
        listName: listNames.get(s.listId as number) ?? `List ${s.listId}`,
        delivered: n(s.delivered),
        uniqueOpens: n(s.uniqueViews),
        uniqueClickers: n(s.uniqueClicks),
        unsubscribes: n(s.unsubscriptions),
      }))
      .sort((a, b) => b.delivered - a.delivered),
  };
}

// ---------------------------------------------------------------- API calls

export async function getListNames(): Promise<Map<number, string>> {
  const names = new Map<number, string>();
  for (let offset = 0; offset < 500; offset += 50) {
    const page = await brevo<{ lists?: RawList[]; count?: number }>(`/contacts/lists?limit=50&offset=${offset}`);
    for (const l of page.lists ?? []) names.set(l.id, l.name);
    if ((page.lists ?? []).length < 50) break;
  }
  return names;
}

/** Most recently sent campaigns, newest first. */
export async function listSentCampaigns(limit = 12): Promise<CampaignSummary[]> {
  const page = await brevo<{ campaigns?: RawCampaign[] }>(
    `/emailCampaigns?status=sent&limit=50&offset=0&sort=desc&excludeHtmlContent=true&statistics=globalStats`
  );
  return (page.campaigns ?? [])
    .map((c) => {
      const g = c.statistics?.globalStats;
      const delivered = n(g?.delivered);
      return {
        id: c.id,
        name: c.name,
        subject: c.subject ?? '',
        sentAt: c.sentDate ?? c.scheduledAt ?? null,
        ...(g
          ? { stats: { delivered, openRate: rate(n(g.uniqueViews), delivered), clickRate: rate(n(g.uniqueClicks), delivered), unsubscribes: n(g.unsubscriptions) } }
          : {}),
      };
    })
    .sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''))
    .slice(0, limit);
}

/** Segment id → name (campaigns are often sent to segments rather than lists). */
export async function getSegmentNames(): Promise<Map<number, string>> {
  const page = await brevo<{ segments?: { id: number; segmentName?: string; name?: string }[] }>(`/contacts/segments?limit=50&offset=0`);
  return new Map((page.segments ?? []).map((s) => [s.id, s.segmentName ?? s.name ?? `Segment ${s.id}`]));
}

/**
 * Brevo returns a campaign's figures only when asked for them by name, and one kind per request:
 * totals (globalStats) and clicks per link (linksStats) come from two calls, merged here.
 */
export async function getCampaignReport(id: number): Promise<CampaignReport> {
  const [totals, links, listNames, segmentNames] = await Promise.all([
    brevo<RawCampaign>(`/emailCampaigns/${id}?statistics=globalStats`),
    brevo<RawCampaign>(`/emailCampaigns/${id}?statistics=linksStats&excludeHtmlContent=true`),
    getListNames(),
    getSegmentNames().catch(() => new Map<number, string>()),
  ]);
  const raw: RawCampaign = { ...totals, statistics: { ...totals.statistics, linksStats: links.statistics?.linksStats } };
  return normaliseCampaign(raw, listNames, segmentNames);
}

// ---------------------------------------------------------------- unsubscribers

export interface Unsubscriber {
  email: string;
  name: string | null;
  /** Lists they have left. */
  lists: string[];
  /** Lists they are on in Brevo (where they came from). */
  onLists?: string[];
}

/** Minimal CSV parser (Brevo exports: quoted fields, comma or semicolon separated). */
export function parseCsv(text: string): Record<string, string>[] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((f) => f.trim()));
  if (!header) return [];
  const keys = header.map((h) => h.trim().toUpperCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Who unsubscribed from a campaign. Brevo builds this as an export file,
 * which usually takes a few seconds.
 */
export async function getCampaignUnsubscribers(id: number, timeoutMs = 25_000): Promise<Unsubscriber[]> {
  const { processId } = await brevo<{ processId: number }>(`/emailCampaigns/${id}/exportRecipients`, {
    method: 'POST',
    body: JSON.stringify({ recipientsType: 'unsubscribed' }),
  });
  const deadline = Date.now() + timeoutMs;
  let exportUrl: string | undefined;
  while (Date.now() < deadline) {
    const p = await brevo<{ status: string; export_url?: string; exportUrl?: string }>(`/processes/${processId}`);
    if (p.status === 'completed') {
      exportUrl = p.export_url ?? p.exportUrl;
      break;
    }
    await sleep(1500);
  }
  if (!exportUrl) throw new BrevoError('Brevo is still preparing the unsubscribe list. Try again in a minute.', 504);

  const csv = await fetch(exportUrl, { cache: 'no-store' });
  if (!csv.ok) throw new BrevoError(`Could not download Brevo's unsubscribe list (${csv.status}).`, csv.status);
  const rows = parseCsv(await csv.text());

  const listNames = await getListNames();
  const people = rows
    .map((r) => {
      // Brevo's export calls the address Email_ID (EMAIL in older exports).
      const email = (r.EMAIL_ID ?? r.EMAIL ?? r['EMAIL ADDRESS'] ?? r.CONTACT ?? '').trim();
      const name = [r.FIRSTNAME ?? r.PRENOM ?? r['FIRST NAME'], r.LASTNAME ?? r.NOM ?? r['LAST NAME']]
        .filter(Boolean)
        .join(' ');
      return { email, name: (name || null) as string | null };
    })
    .filter((p) => p.email.includes('@'));

  // Which lists each person left; kept small so this stays quick.
  const out: Unsubscriber[] = [];
  for (const p of people.slice(0, 50)) {
    let lists: string[] = [];
    let onLists: string[] = [];
    try {
      const c = await brevo<{ listIds?: number[]; listUnsubscribed?: number[]; emailBlacklisted?: boolean; attributes?: Record<string, unknown> }>(
        `/contacts/${encodeURIComponent(p.email)}`
      );
      lists = (c.listUnsubscribed ?? []).map((l) => listNames.get(l) ?? `List ${l}`);
      // Unsubscribing from a campaign sent to segments blocks all marketing email rather than one list.
      if (!lists.length && c.emailBlacklisted) lists = ['All BlckBx emails'];
      onLists = (c.listIds ?? []).map((l) => listNames.get(l) ?? `List ${l}`);
      // Names are no longer in the export; take them from the contact's own record.
      if (!p.name) {
        const a = c.attributes ?? {};
        const name = [a.FIRSTNAME ?? a.PRENOM, a.LASTNAME ?? a.NOM].filter((x) => typeof x === 'string' && x.trim()).join(' ');
        if (name) p.name = name;
      }
    } catch {
      /* contact deleted since; keep the row without lists */
    }
    out.push({ ...p, lists, onLists });
  }
  return out;
}

// ---------------------------------------------------------------- sign-ups

export interface ListSignups {
  listId: number | null;
  listName: string;
  current: number;
  previous: number;
}

export interface BrevoSignups {
  current: number;
  previous: number;
  byList: ListSignups[];
}

interface RawContact {
  createdAt: string;
  listIds?: number[];
}

export function countSignups(
  contacts: RawContact[],
  current: Period,
  previous: Period,
  listNames: Map<number, string>
): BrevoSignups {
  const inPeriod = (iso: string, p: Period) => {
    const d = iso.slice(0, 10);
    return d >= p.start && d <= p.end;
  };
  const byList = new Map<number | null, ListSignups>();
  let cur = 0;
  let prev = 0;
  for (const c of contacts) {
    const isCur = inPeriod(c.createdAt, current);
    const isPrev = inPeriod(c.createdAt, previous);
    if (!isCur && !isPrev) continue;
    if (isCur) cur++;
    if (isPrev) prev++;
    const ids = c.listIds?.length ? c.listIds : [null];
    for (const id of ids) {
      const row = byList.get(id) ?? {
        listId: id,
        listName: id === null ? 'Not on a list' : listNames.get(id) ?? `List ${id}`,
        current: 0,
        previous: 0,
      };
      if (isCur) row.current++;
      if (isPrev) row.previous++;
      byList.set(id, row);
    }
  }
  return {
    current: cur,
    previous: prev,
    byList: [...byList.values()].sort((a, b) => b.current - a.current || b.previous - a.previous),
  };
}

async function contactsCreatedSince(day: string): Promise<RawContact[]> {
  const since = `${day}T00:00:00.000Z`;
  const contacts: RawContact[] = [];
  for (let offset = 0; offset < 20_000; offset += 1000) {
    const page = await brevo<{ contacts?: RawContact[] }>(
      `/contacts?limit=1000&offset=${offset}&sort=desc&createdSince=${encodeURIComponent(since)}`
    );
    contacts.push(...(page.contacts ?? []));
    if ((page.contacts ?? []).length < 1000) break;
  }
  return contacts;
}

/** New Brevo contacts in each window, by the lists they joined. */
export async function getBrevoSignups(current: Period, previous: Period): Promise<BrevoSignups> {
  const contacts = await contactsCreatedSince(previous.start);
  return countSignups(contacts, current, previous, await getListNames());
}

/** "2026-10-31T23:30:00Z" → "2026-10" in UK time. */
export function londonMonth(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit' }).formatToParts(
    new Date(iso)
  );
  return `${parts.find((p) => p.type === 'year')?.value}-${parts.find((p) => p.type === 'month')?.value}`;
}

/** A day with at least this many new contacts is treated as a list being imported, not people signing up. */
export const BULK_IMPORT_DAY = 100;

/** New Brevo contacts per UK calendar month, plus the days when a large batch was added at once. Deleted contacts are not counted. */
export async function getBrevoContactsByMonth(start: string): Promise<{ months: Map<string, number>; bulkDays: { day: string; contacts: number }[] }> {
  const months = new Map<string, number>();
  const days = new Map<string, number>();
  for (const c of await contactsCreatedSince(start)) {
    const month = londonMonth(c.createdAt);
    months.set(month, (months.get(month) ?? 0) + 1);
    const day = c.createdAt.slice(0, 10);
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  const bulkDays = [...days.entries()]
    .filter(([, n]) => n >= BULK_IMPORT_DAY)
    .map(([day, contacts]) => ({ day, contacts }))
    .sort((a, b) => a.day.localeCompare(b.day));
  return { months, bulkDays };
}

/** The day Brevo's oldest remaining contact was added: when BlckBx started recording contacts in Brevo. */
export async function getBrevoDataStart(): Promise<string | null> {
  const page = await brevo<{ contacts?: RawContact[] }>(`/contacts?limit=1&offset=0&sort=asc`);
  return page.contacts?.[0]?.createdAt.slice(0, 10) ?? null;
}
