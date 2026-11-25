import * as XLSX from 'xlsx';

/**
 * Reads LinkedIn company-page exports (Page admin → Analytics → Export):
 * - content:   sheets "Metrics" (daily) and "All posts"
 * - followers: sheet "New followers" (daily) plus breakdowns
 * - visitors:  sheet "Visitor metrics" (daily) plus breakdowns
 * Columns are found by header name, never by position, so a reordered export
 * still works and a different file is refused with a plain message.
 * Files come from users: size is capped by the caller, rows are capped here,
 * and every value is validated before it is stored.
 */
export type LinkedinKind = 'content' | 'followers' | 'visitors';

export interface ContentDay {
  day: string;
  impressions: number;
  uniqueImpressions: number | null;
  clicks: number;
  reactions: number;
  comments: number;
  reposts: number;
}

export interface LinkedinPost {
  link: string;
  title: string;
  postedBy: string | null;
  createdDay: string;
  contentType: string | null;
  impressions: number | null;
  views: number | null;
  clicks: number | null;
  likes: number | null;
  comments: number | null;
  reposts: number | null;
  follows: number | null;
}

export interface AudienceRow {
  dimension: AudienceDimension;
  name: string;
  value: number;
}

export type AudienceDimension = 'location' | 'job_function' | 'seniority' | 'industry' | 'company_size';

export type ParsedLinkedin =
  | { kind: 'content'; days: ContentDay[]; posts: LinkedinPost[]; start: string; end: string }
  | { kind: 'followers'; days: { day: string; newFollowers: number }[]; audience: AudienceRow[]; start: string; end: string }
  | {
      kind: 'visitors';
      days: { day: string; pageViews: number; uniqueVisitors: number }[];
      audience: AudienceRow[];
      start: string;
      end: string;
    };

export class LinkedinFileError extends Error {}

const MAX_ROWS = 2000;
const AUDIENCE_SHEETS: Record<string, AudienceDimension> = {
  location: 'location',
  'job function': 'job_function',
  seniority: 'seniority',
  industry: 'industry',
  'company size': 'company_size',
};

type Grid = unknown[][];

function sheet(wb: XLSX.WorkBook, name: string): Grid | null {
  const key = wb.SheetNames.find((n) => n.trim().toLowerCase() === name.toLowerCase());
  if (!key) return null;
  return XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[key], { header: 1, raw: true, defval: null, blankrows: false });
}

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** The header row is the first row that contains every required column (LinkedIn puts a note above some). */
function findHeader(grid: Grid, required: string[]): { row: number; col: (name: string) => number } {
  for (let r = 0; r < Math.min(grid.length, 5); r++) {
    const cells = (grid[r] ?? []).map(norm);
    if (required.every((h) => cells.includes(h))) {
      return { row: r, col: (name) => cells.indexOf(name.toLowerCase()) };
    }
  }
  throw new LinkedinFileError(`It is missing the expected columns (${required.slice(0, 3).join(', ')}…).`);
}

/** LinkedIn writes dates as MM/DD/YYYY (UTC). Also accepts YYYY-MM-DD and Excel date numbers. */
export function parseLinkedinDate(v: unknown): string | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 30000 && v < 80000) {
    const ms = Math.round((v - 25569) * 86_400_000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  const s = String(v ?? '').trim();
  let y: number, m: number, d: number;
  let match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (match) {
    [m, d, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else return null;
  const t = Date.UTC(y, m - 1, d);
  const iso = new Date(t).toISOString().slice(0, 10);
  // Rejects 02/30 and similar.
  return iso === `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` && y >= 2003 && y <= 2100 ? iso : null;
}

/** Whole, non-negative counts; blank cells stay null. */
function count(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  if (!Number.isFinite(n) || n < 0 || n > 1e9) return null;
  return Math.round(n);
}

function text(v: unknown, max: number): string {
  return String(v ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);
}

function dailyRows<T>(grid: Grid, required: string[], read: (row: unknown[], col: (n: string) => number) => T | null): T[] {
  const { row, col } = findHeader(grid, required);
  const out: T[] = [];
  for (const r of grid.slice(row + 1)) {
    const v = read(r, col);
    if (v) out.push(v);
  }
  return out;
}

function span(days: { day: string }[]): { start: string; end: string } {
  if (!days.length) throw new LinkedinFileError('It has no dated rows.');
  const sorted = days.map((d) => d.day).sort();
  return { start: sorted[0], end: sorted[sorted.length - 1] };
}

function dedupeDays<T extends { day: string }>(days: T[]): T[] {
  return [...new Map(days.map((d) => [d.day, d])).values()].sort((a, b) => a.day.localeCompare(b.day));
}

function audience(wb: XLSX.WorkBook): AudienceRow[] {
  const out: AudienceRow[] = [];
  for (const [sheetName, dimension] of Object.entries(AUDIENCE_SHEETS)) {
    const grid = sheet(wb, sheetName);
    if (!grid || !grid.length) continue;
    for (const r of grid.slice(1, 201)) {
      const name = text(r[0], 120);
      const value = count(r[1]);
      if (name && value !== null) out.push({ dimension, name, value });
    }
  }
  return out;
}

export function parseLinkedinFile(data: ArrayBuffer | Uint8Array): ParsedLinkedin {
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(data, { type: 'array', sheetRows: MAX_ROWS, cellFormula: false, cellHTML: false, cellStyles: false });
  } catch {
    throw new LinkedinFileError("It isn't a spreadsheet we can read. Upload the .xls file exactly as LinkedIn exported it.");
  }

  const metrics = sheet(wb, 'Metrics');
  const followers = sheet(wb, 'New followers');
  const visitors = sheet(wb, 'Visitor metrics');

  if (metrics) {
    const days = dedupeDays(
      dailyRows(
        metrics,
        ['date', 'impressions (total)', 'clicks (total)', 'reactions (total)', 'comments (total)', 'reposts (total)'],
        (r, col) => {
          const day = parseLinkedinDate(r[col('date')]);
          const impressions = count(r[col('impressions (total)')]);
          if (!day || impressions === null) return null;
          const u = col('unique impressions (organic)');
          return {
            day,
            impressions,
            uniqueImpressions: u >= 0 ? count(r[u]) : null,
            clicks: count(r[col('clicks (total)')]) ?? 0,
            reactions: count(r[col('reactions (total)')]) ?? 0,
            comments: count(r[col('comments (total)')]) ?? 0,
            reposts: count(r[col('reposts (total)')]) ?? 0,
          };
        }
      )
    );
    const postGrid = sheet(wb, 'All posts');
    const posts: LinkedinPost[] = [];
    if (postGrid && postGrid.length) {
      const { row, col } = findHeader(postGrid, ['post title', 'post link', 'created date', 'impressions']);
      const c = (name: string, r: unknown[]) => (col(name) >= 0 ? r[col(name)] : null);
      for (const r of postGrid.slice(row + 1)) {
        const link = text(c('post link', r), 300);
        const createdDay = parseLinkedinDate(c('created date', r));
        // Only real LinkedIn post links are kept, so nothing else can be rendered as a link.
        if (!/^https:\/\/(www\.)?linkedin\.com\//.test(link) || !createdDay) continue;
        posts.push({
          link,
          title: text(c('post title', r), 600) || 'Untitled post',
          postedBy: text(c('posted by', r), 120) || null,
          createdDay,
          contentType: text(c('content type', r), 60) || null,
          impressions: count(c('impressions', r)),
          views: count(c('views', r)),
          clicks: count(c('clicks', r)),
          likes: count(c('likes', r)),
          comments: count(c('comments', r)),
          reposts: count(c('reposts', r)),
          follows: count(c('follows', r)),
        });
      }
    }
    return { kind: 'content', days, posts, ...span(days) };
  }

  if (followers) {
    const days = dedupeDays(
      dailyRows(followers, ['date', 'total followers'], (r, col) => {
        const day = parseLinkedinDate(r[col('date')]);
        const n = count(r[col('total followers')]);
        return day && n !== null ? { day, newFollowers: n } : null;
      })
    );
    return { kind: 'followers', days, audience: audience(wb), ...span(days) };
  }

  if (visitors) {
    const days = dedupeDays(
      dailyRows(visitors, ['date', 'total page views (total)', 'total unique visitors (total)'], (r, col) => {
        const day = parseLinkedinDate(r[col('date')]);
        const views = count(r[col('total page views (total)')]);
        const uniques = count(r[col('total unique visitors (total)')]);
        return day && views !== null && uniques !== null ? { day, pageViews: views, uniqueVisitors: uniques } : null;
      })
    );
    return { kind: 'visitors', days, audience: audience(wb), ...span(days) };
  }

  throw new LinkedinFileError(
    "It doesn't look like a LinkedIn page export. Use the Content, Followers or Visitors export from your page's Analytics."
  );
}

/** "London Area, United Kingdom, United Kingdom" → "London Area, United Kingdom" */
export function tidyPlace(name: string): string {
  const parts = name.split(',').map((p) => p.trim()).filter(Boolean);
  return parts.filter((p, i) => i === 0 || p !== parts[i - 1]).join(', ');
}

/** First line of a post, shortened for lists. */
export function postHeadline(title: string, max = 140): string {
  const first = title.split(/\n/).map((l) => l.trim()).find(Boolean) ?? title;
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
}
